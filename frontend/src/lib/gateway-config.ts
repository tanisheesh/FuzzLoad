export interface Upstream {
  id: string;
  name: string;
  url: string;
  cores: number;
}

export interface Measurement {
  statusCode: number;
  p50LatencyMs: number;
  p95LatencyMs: number;
  anfisScore: number;
  gpScore: number;
  assignedWeightPct: number;
  status: "probed" | "slow" | "offline";
}

export interface WeightedUpstream extends Upstream {
  weight: number;
}

export const CONFIG_TABS = [
  ["go", "GO SDK"],
  ["cli", "CLI"],
  ["json", "JSON"],
  ["docker", "DOCKER"],
  ["python", "PYTHON"],
] as const;

export type ConfigTab = (typeof CONFIG_TABS)[number][0];

function goConfig(upstreams: WeightedUpstream[]): string {
  const specs = upstreams.map(
    (u) =>
      `\t\t\t{ID: ${JSON.stringify(u.id)}, URL: ${JSON.stringify(u.url)}, CapacityCores: ${u.cores}, InitialWeight: ${u.weight.toFixed(2)}},`,
  );
  return `// go get github.com/tanisheesh/FuzzLoad/proxy-go/pkg/fuzzload@v1.0.1
package main

import (
\t"context"
\t"log"
\t"net/http"

\t"github.com/tanisheesh/FuzzLoad/proxy-go/pkg/fuzzload"
)

func main() {
\tproxy, err := fuzzload.NewProxy(fuzzload.Config{
\t\tAlgorithm: fuzzload.AlgoFuzzLoad,
\t\tUpstreams: []fuzzload.UpstreamSpec{
${specs.join("\n")}
\t\t},
\t})
\tif err != nil {
\t\tlog.Fatal(err)
\t}
\tproxy.StartAutoControlLoop(context.Background(), fuzzload.DefaultAdaptiveConfig())
\tlog.Fatal(http.ListenAndServe(":8080", proxy.ControlMux()))
}`;
}

function cliConfig(upstreams: WeightedUpstream[]): string {
  return `# Go data plane (standalone pure-Go Neuro-Fuzzy + GP auto-tuner)
fuzzload-proxy \\
  --upstreams "${upstreams.map((u) => u.url).join(",")}" \\
  --weights "${upstreams.map((u) => u.weight.toFixed(2)).join(",")}" \\
  --policy fuzzload --port 8080 --standalone-auto

# Or the Python control plane (5-Layer ANFIS + Symbolic GP)
fuzzload start --policy fuzzload --port 8000`;
}

function jsonConfig(upstreams: WeightedUpstream[]): string {
  return JSON.stringify(
    {
      policy: "fuzzload",
      upstreams: upstreams.map((u) => ({ ...u, weight: Number(u.weight.toFixed(2)) })),
    },
    null,
    2,
  );
}

function dockerConfig(upstreams: WeightedUpstream[]): string {
  return `services:
  fuzzload-gateway:
    build: https://github.com/tanisheesh/FuzzLoad.git
    ports:
      - "8080:8080"
      - "8000:8000"
    environment:
      FUZZLOAD_POLICY: fuzzload
      FUZZLOAD_UPSTREAMS: ${JSON.stringify(upstreams.map((u) => u.url).join(","))}
      FUZZLOAD_WEIGHTS: "${upstreams.map((u) => u.weight.toFixed(2)).join(",")}"`;
}

function pythonConfig(upstreams: WeightedUpstream[]): string {
  const specs = upstreams.map(
    (u) => `        {"id": ${JSON.stringify(u.id)}, "url": ${JSON.stringify(u.url)}, "cores": ${u.cores}},`,
  );
  return `from fuzzload import FuzzLoadRouter

router = FuzzLoadRouter(
    upstreams=[
${specs.join("\n")}
    ]
)

target_url = router.select_upstream()`;
}

const BUILDERS: Record<ConfigTab, (upstreams: WeightedUpstream[]) => string> = {
  go: goConfig,
  cli: cliConfig,
  json: jsonConfig,
  docker: dockerConfig,
  python: pythonConfig,
};

export function buildGatewayConfig(tab: ConfigTab, upstreams: WeightedUpstream[]): string {
  return BUILDERS[tab](upstreams);
}
