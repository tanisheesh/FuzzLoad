"use client";

import { useState, type SyntheticEvent } from "react";
import { UpstreamCard } from "@/components/playground/upstream-card";
import {
  buildGatewayConfig,
  CONFIG_TABS,
  type ConfigTab,
  type Measurement,
  type Upstream,
} from "@/lib/gateway-config";
import { MAX_PROBE_TARGETS } from "@/lib/probe-request";

const MAX_LOG_LINES = 15;

const INITIAL_UPSTREAMS: Upstream[] = [
  { id: "up-1", name: "Static JSON API", url: "https://jsonplaceholder.typicode.com/posts/1", cores: 4 },
  { id: "up-2", name: "Echo API", url: "https://httpbin.org/get", cores: 2 },
  { id: "up-3", name: "Echo API (1s delay)", url: "https://httpbin.org/delay/1", cores: 1 },
];

interface ProbeResult extends Measurement {
  id: string;
  url: string;
}

async function requestProbe(upstreams: Upstream[], requestsPerTarget: number): Promise<ProbeResult[]> {
  const res = await fetch("/api/probe", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ requestsPerTarget, targets: upstreams }),
  });
  const data: { targets?: ProbeResult[]; error?: string } = await res.json();
  if (!res.ok || !data.targets) throw new Error(data.error ?? `Probe failed (HTTP ${res.status})`);
  return data.targets;
}

export function HttpProber() {
  const [upstreams, setUpstreams] = useState(INITIAL_UPSTREAMS);
  const [measurements, setMeasurements] = useState<Record<string, Measurement>>({});
  const [newName, setNewName] = useState("");
  const [newUrl, setNewUrl] = useState("");
  const [newCores, setNewCores] = useState(2);
  const [burstRequests, setBurstRequests] = useState(4);
  const [isProbing, setIsProbing] = useState(false);
  const [configTab, setConfigTab] = useState<ConfigTab>("go");
  const [copyLabel, setCopyLabel] = useState("[COPY]");
  const [probeLogs, setProbeLogs] = useState<string[]>([
    "[READY] Add public HTTP(S) URLs, then click EXECUTE HTTP BURST to measure them from the server.",
  ]);

  const poolFull = upstreams.length >= MAX_PROBE_TARGETS;
  const log = (...lines: string[]) => setProbeLogs((prev) => [...lines, ...prev].slice(0, MAX_LOG_LINES));

  const handleAddUpstream = (event: SyntheticEvent) => {
    event.preventDefault();
    const url = newUrl.trim();
    if (!url || poolFull) return;
    const name = (newName.trim() || new URL(url).host).slice(0, 120);
    // Shares are relative to the pool, so a changed pool invalidates them.
    setMeasurements({});
    setUpstreams((prev) => [...prev, { id: `up-${Date.now()}`, name, url, cores: newCores }]);
    setNewName("");
    setNewUrl("");
    log(`[REGISTERED] ${url} (${newCores}vCPU) added to upstream pool.`);
  };

  const handleRemove = (id: string) => {
    setMeasurements({});
    setUpstreams((prev) => prev.filter((upstream) => upstream.id !== id));
  };

  const handleProbe = async () => {
    setIsProbing(true);
    log(`[PROBING] ${burstRequests} HTTP GET requests to each of ${upstreams.length} targets...`);
    try {
      const results = await requestProbe(upstreams, burstRequests);
      setMeasurements(Object.fromEntries(results.map((result) => [result.id, result])));
      log(
        ...results.map((r) =>
          r.statusCode === 0
            ? `[UNREACHABLE] ${r.url} => SHARE=${r.assignedWeightPct}%`
            : `[HTTP ${r.statusCode}] ${r.url} -> P50=${r.p50LatencyMs}ms, P95=${r.p95LatencyMs}ms => ANFIS=${r.anfisScore}, GP=${r.gpScore} => SHARE=${r.assignedWeightPct}%`,
        ),
      );
    } catch (err) {
      log(`[ERROR] ${err instanceof Error ? err.message : "Probe request failed"}`);
    } finally {
      setIsProbing(false);
    }
  };

  const configText = buildGatewayConfig(
    configTab,
    upstreams.map((upstream) => ({
      ...upstream,
      weight: (measurements[upstream.id]?.assignedWeightPct ?? 100 / upstreams.length) / 100,
    })),
  );

  const handleCopyConfig = async () => {
    try {
      await navigator.clipboard.writeText(configText);
      setCopyLabel("[COPIED]");
    } catch {
      setCopyLabel("[BLOCKED]");
    }
    setTimeout(() => setCopyLabel("[COPY]"), 1800);
  };

  return (
    <main className="flex-1 max-w-[1400px] w-full mx-auto px-3 sm:px-6 lg:px-8 pt-6 sm:pt-8 space-y-5 sm:space-y-6">
      {/* HEADER */}
      <div className="border border-[#222220] bg-[#0e0e0e] p-5 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        <div className="min-w-0">
          <div className="font-mono text-[11px] sm:text-xs text-[#ff5500] uppercase tracking-widest mb-2">
            // REAL SERVER-SIDE HTTP BENCHMARK &amp; WEIGHT CALCULATOR
          </div>
          <h1 className="font-display font-black text-3xl sm:text-4xl lg:text-5xl uppercase text-[#f2efe9]">
            BENCHMARK ANY LIVE URL OR UPSTREAM API
          </h1>
          <p className="text-xs sm:text-sm text-[#88857e] mt-2 max-w-2xl leading-relaxed">
            Enter any live URL or API endpoint below. When you execute a probe burst, the server sends real HTTP GET requests (targets in parallel, one request at a time per target), measures P50/P95 response times, and converts them into ANFIS + GP routing weights.
          </p>
        </div>
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 shrink-0 font-mono">
          <div className="border border-[#3a3834] bg-[#151515] px-3 py-2.5 text-xs flex items-center justify-between">
            <span className="text-[#88857e] mr-2">BURST:</span>
            <select
              aria-label="Burst Requests Per URL"
              value={burstRequests}
              onChange={(e) => setBurstRequests(Number(e.target.value))}
              className="bg-transparent font-bold text-[#f2efe9] cursor-pointer"
            >
              <option value={2} className="bg-[#0e0e0e]">2 REQS/URL</option>
              <option value={4} className="bg-[#0e0e0e]">4 REQS/URL</option>
              <option value={6} className="bg-[#0e0e0e]">6 REQS/URL</option>
            </select>
          </div>
          <button
            type="button"
            onClick={handleProbe}
            disabled={isProbing}
            className="brutal-btn brutal-btn-primary w-full sm:w-auto"
          >
            {isProbing ? "PROBING UPSTREAMS..." : "▶ EXECUTE HTTP BURST"}
          </button>
        </div>
      </div>
      {/* ADD TARGET FORM */}
      <form
        onSubmit={handleAddUpstream}
        className="panel-frame p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-12 gap-3 items-end font-mono"
      >
        <div className="sm:col-span-3">
          <label htmlFor="node-alias" className="block text-[10px] text-[#88857e] uppercase mb-1">
            NODE ALIAS (OPTIONAL)
          </label>
          <input
            id="node-alias"
            type="text"
            placeholder="e.g. prod-api-east"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            className="w-full bg-[#080808] border border-[#3a3834] px-3 py-2.5 text-xs text-[#f2efe9] focus:border-[#ff5500]"
          />
        </div>
        <div className="sm:col-span-6">
          <label htmlFor="target-url" className="block text-[10px] text-[#88857e] uppercase mb-1">
            TARGET HTTPS / HTTP URL TO PROBE
          </label>
          <input
            id="target-url"
            type="url"
            required
            placeholder="https://your-domain-or-api.com"
            value={newUrl}
            onChange={(e) => setNewUrl(e.target.value)}
            className="w-full bg-[#080808] border border-[#3a3834] px-3 py-2.5 text-xs text-[#f2efe9] focus:border-[#ff5500]"
          />
        </div>
        <div className="sm:col-span-1">
          <label htmlFor="target-cores" className="block text-[10px] text-[#88857e] uppercase mb-1">CORES</label>
          <select
            id="target-cores"
            value={newCores}
            onChange={(e) => setNewCores(Number(e.target.value))}
            className="w-full bg-[#080808] border border-[#3a3834] px-2 py-2.5 text-xs text-[#f2efe9]"
          >
            <option value={1}>1c</option>
            <option value={2}>2c</option>
            <option value={4}>4c</option>
            <option value={8}>8c</option>
          </select>
        </div>
        <div className="sm:col-span-2">
          <button type="submit" disabled={poolFull} className="brutal-btn w-full">
            {poolFull ? "POOL FULL" : "+ ADD TARGET"}
          </button>
        </div>
      </form>
      {/* TARGET POOL + LOGS */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6">
        <div className="lg:col-span-7 space-y-3 min-w-0">
          {upstreams.map((upstream) => (
            <UpstreamCard
              key={upstream.id}
              upstream={upstream}
              measurement={measurements[upstream.id]}
              canRemove={upstreams.length > 1}
              onRemove={() => handleRemove(upstream.id)}
            />
          ))}
        </div>
        <div className="lg:col-span-5 space-y-5 sm:space-y-6 min-w-0">
          <div className="panel-frame">
            <div className="panel-header">
              <span>GENERATED GATEWAY CONFIG</span>
              <button
                type="button"
                onClick={handleCopyConfig}
                className="text-[#ff5500] hover:underline font-bold cursor-pointer"
              >
                {copyLabel}
              </button>
            </div>
            <div className="grid grid-cols-5 border-b border-[#222220] font-mono text-[10px]">
              {CONFIG_TABS.map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  aria-pressed={configTab === key}
                  onClick={() => setConfigTab(key)}
                  className={`py-2 font-bold border-r border-[#222220] last:border-r-0 cursor-pointer ${
                    configTab === key
                      ? "bg-[#ff5500] text-[#080808]"
                      : "bg-[#0b0b0b] text-[#88857e] hover:text-[#f2efe9]"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            <div className="p-3.5 sm:p-4">
              <pre tabIndex={0} className="p-3 bg-[#080808] border border-[#222220] font-mono text-[11px] sm:text-xs text-[#00e676] overflow-x-auto custom-scrollbar leading-relaxed max-h-64">
                {configText}
              </pre>
            </div>
          </div>
          <div className="panel-frame">
            <div className="panel-header">
              <span>SERVER-SIDE HTTP PROBE TELEMETRY LOG</span>
              <span>/api/probe</span>
            </div>
            <div
              role="log"
              tabIndex={0}
              className="p-3.5 sm:p-4 font-mono text-[11px] text-[#88857e] space-y-2 max-h-72 overflow-y-auto custom-scrollbar break-words"
            >
              {probeLogs.map((log, index) => (
                <div
                  key={index}
                  className="border-b border-[#222220] pb-1.5 last:border-none text-[#f2efe9]"
                >
                  {log}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
