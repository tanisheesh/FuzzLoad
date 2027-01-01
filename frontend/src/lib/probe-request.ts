export const MAX_PROBE_TARGETS = 8;
export const MAX_REQUESTS_PER_TARGET = 10;
const DEFAULT_REQUESTS_PER_TARGET = 4;

export interface ProbeTargetInput {
  id: string;
  name: string;
  url: string;
  cores: number;
}

export interface ProbeRequest {
  targets: ProbeTargetInput[];
  requestsPerTarget: number;
}

function isBoundedString(value: unknown, maxLength: number): value is string {
  return typeof value === "string" && value.length > 0 && value.length <= maxLength;
}

function parseTarget(value: unknown): ProbeTargetInput | null {
  if (typeof value !== "object" || value === null) return null;
  const { id, name, url, cores = 2 } = value as Record<string, unknown>;
  if (!isBoundedString(id, 64) || !isBoundedString(name, 120) || !isBoundedString(url, 2048)) return null;
  if (typeof cores !== "number" || !(cores >= 0.5 && cores <= 64)) return null;
  return { id, name, url, cores };
}

/** Validates an untrusted /api/probe body. Returns a message when the request is unusable. */
export function parseProbeRequest(body: unknown): ProbeRequest | { error: string } {
  if (typeof body !== "object" || body === null) return { error: "Request body must be a JSON object" };
  const { targets, requestsPerTarget = DEFAULT_REQUESTS_PER_TARGET } = body as Record<string, unknown>;

  if (!Array.isArray(targets) || targets.length === 0) return { error: "No targets provided" };
  if (targets.length > MAX_PROBE_TARGETS) return { error: `At most ${MAX_PROBE_TARGETS} targets are allowed` };
  if (
    typeof requestsPerTarget !== "number" ||
    !Number.isInteger(requestsPerTarget) ||
    requestsPerTarget < 1 ||
    requestsPerTarget > MAX_REQUESTS_PER_TARGET
  ) {
    return { error: `requestsPerTarget must be an integer from 1 to ${MAX_REQUESTS_PER_TARGET}` };
  }

  const parsed: ProbeTargetInput[] = [];
  for (const target of targets) {
    const valid = parseTarget(target);
    if (!valid) return { error: "Each target needs id, name, url, and cores between 0.5 and 64" };
    parsed.push(valid);
  }
  return { targets: parsed, requestsPerTarget };
}
