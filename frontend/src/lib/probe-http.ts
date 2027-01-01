import http from "node:http";
import https from "node:https";
import type { LookupFunction } from "node:net";
import type { ResolvedTarget } from "./probe-guard.ts";

const MAX_BODY_BYTES = 65536;

export interface ProbeResponse {
  statusCode: number;
  bytesReceived: number;
  serverHeader: string;
}

/**
 * DNS lookup that always answers with the already validated address. Node asks for `all: true`
 * when it races address families, and then expects an array instead of positional arguments.
 */
export function createPinnedLookup(address: string, family: 4 | 6): LookupFunction {
  return (_hostname, options, callback) => {
    if (options.all) {
      callback(null, [{ address, family }]);
    } else {
      callback(null, address, family);
    }
  };
}

/** GET over a socket pinned to the validated IP, without following redirects. */
export function pinnedHttpGet(target: ResolvedTarget, timeoutMs: number): Promise<ProbeResponse> {
  return new Promise((resolve, reject) => {
    const { parsed, pinnedIp, family } = target;
    const hostname = parsed.hostname.replace(/^\[|\]$/g, "");
    const transport = parsed.protocol === "https:" ? https : http;

    const req = transport.request(
      {
        protocol: parsed.protocol,
        hostname,
        port: parsed.port || undefined,
        path: `${parsed.pathname}${parsed.search}`,
        method: "GET",
        lookup: createPinnedLookup(pinnedIp, family),
        signal: AbortSignal.timeout(timeoutMs),
        headers: {
          Host: parsed.host,
          "User-Agent": "FuzzLoad-Adaptive-Load-Balancer/1.1 (+https://fuzzload.tanisheesh.in)",
          Connection: "close",
        },
      },
      (res) => {
        const statusCode = res.statusCode ?? 0;
        if (statusCode >= 300 && statusCode < 400) {
          res.destroy();
          reject(new Error(`Redirects are disabled during probing (HTTP ${statusCode})`));
          return;
        }
        const fallbackServer = res.headers["x-vercel-id"] ? "Vercel Edge" : "Origin";
        const serverHeader = String(res.headers.server ?? fallbackServer);
        let bytesReceived = 0;
        res.on("data", (chunk: Buffer) => {
          bytesReceived += chunk.length;
          if (bytesReceived > MAX_BODY_BYTES) res.destroy();
        });
        res.on("error", reject);
        res.on("close", () => resolve({ statusCode, bytesReceived, serverHeader }));
      },
    );
    req.on("error", reject);
    req.end();
  });
}
