import { NextRequest, NextResponse } from "next/server";
import { resolveAndValidateTarget } from "@/lib/probe-guard";
import { pinnedHttpGet } from "@/lib/probe-http";
import { parseProbeRequest, type ProbeTargetInput } from "@/lib/probe-request";

export const maxDuration = 30;

const REQUEST_TIMEOUT_MS = 6000;
// Leaves room for one last request timeout inside maxDuration.
const TARGET_BUDGET_MS = 20000;
const FAILED_PROBE_MIN_MS = 850;

function computePercentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  const pos = (sorted.length - 1) * p;
  const base = Math.floor(pos);
  const next = sorted[Math.min(sorted.length - 1, base + 1)];
  return sorted[base] + (pos - base) * (next - sorted[base]);
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function round(value: number, digits: number): number {
  return Number(value.toFixed(digits));
}

function blockedResult(target: ProbeTargetInput) {
  return {
    ...target,
    statusCode: 400,
    bytesReceived: 0,
    serverHeader: "Blocked",
    p50LatencyMs: 999,
    p95LatencyMs: 999,
    p99LatencyMs: 999,
    errorRate: 1,
    estimatedCpu: 0.99,
    anfisScore: 1,
    gpScore: 1,
    rawWeight: 0.01,
    samples: [] as number[],
  };
}

async function probeTarget(target: ProbeTargetInput, burstCount: number) {
  const resolved = await resolveAndValidateTarget(target.url);
  if (!resolved) return blockedResult(target);

  const latencies: number[] = [];
  let statusCode = 0;
  let bytesReceived = 0;
  let serverHeader = "Unreachable";
  let errors = 0;
  const deadline = performance.now() + TARGET_BUDGET_MS;

  for (let i = 0; i < burstCount && performance.now() < deadline; i++) {
    const start = performance.now();
    try {
      const response = await pinnedHttpGet(resolved, REQUEST_TIMEOUT_MS);
      latencies.push(performance.now() - start);
      ({ statusCode, bytesReceived, serverHeader } = response);
      if (statusCode < 200 || statusCode >= 400) errors += 1;
    } catch {
      // A failed request is a measurement: it counts as an error with a latency penalty.
      latencies.push(Math.max(performance.now() - start, FAILED_PROBE_MIN_MS));
      errors += 1;
    }
  }

  latencies.sort((a, b) => a - b);
  const p95 = computePercentile(latencies, 0.95);
  const errorRate = errors / latencies.length;

  // Closed-form approximation of the ANFIS + GP scorers, fed with the measured HTTP telemetry.
  const normLat = Math.min(1, p95 / 600);
  const estimatedCpu = Math.min(0.95, 0.15 + normLat * 0.65 + errorRate * 0.5);
  const anfisScore = clamp(
    100 * Math.exp(-1.35 * normLat - 0.65 * Math.pow(estimatedCpu, 1.5) - 2.2 * errorRate),
    2,
    99.5,
  );
  const gpRaw = (1 - estimatedCpu * estimatedCpu) / (0.25 + normLat * (1 + errorRate * 3));
  const gpScore = clamp((gpRaw / 4) * 100, 2, 99.5);
  const rawWeight =
    Math.pow(0.58 * anfisScore + 0.42 * gpScore, 1.85) * Math.sqrt(Math.max(1, target.cores) / 2);

  return {
    ...target,
    statusCode,
    bytesReceived,
    serverHeader,
    p50LatencyMs: round(computePercentile(latencies, 0.5), 1),
    p95LatencyMs: round(p95, 1),
    p99LatencyMs: round(computePercentile(latencies, 0.99), 1),
    errorRate: round(errorRate, 3),
    estimatedCpu: round(estimatedCpu, 2),
    anfisScore: round(anfisScore, 1),
    gpScore: round(gpScore, 1),
    rawWeight: errorRate === 1 ? 0.01 : rawWeight,
    samples: latencies.map((latency) => round(latency, 1)),
  };
}

export async function POST(req: NextRequest) {
  const body: unknown = await req.json().catch(() => null);
  const request = parseProbeRequest(body);
  if ("error" in request) {
    return NextResponse.json({ error: request.error }, { status: 400 });
  }

  const results = await Promise.all(
    request.targets.map((target) => probeTarget(target, request.requestsPerTarget)),
  );
  const totalWeight = results.reduce((sum, result) => sum + result.rawWeight, 0) || 1;

  return NextResponse.json({
    status: "ok",
    burstCount: request.requestsPerTarget,
    timestamp: new Date().toISOString(),
    targets: results.map((result) => ({
      ...result,
      assignedWeightPct: Math.max(1, Math.round((result.rawWeight / totalWeight) * 100)),
      status: result.errorRate >= 1 ? "offline" : result.p95LatencyMs > 250 ? "slow" : "probed",
    })),
  });
}
