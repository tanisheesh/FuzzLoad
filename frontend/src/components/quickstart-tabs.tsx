"use client";

import { useState } from "react";

const QUICKSTART_TABS = {
  gosdk: {
    label: "GO SDK",
    code: `// go get github.com/tanisheesh/FuzzLoad/proxy-go/pkg/fuzzload@v1.1.0
import (
    "context"
    "log"
    "net/http"
    "os"

    "github.com/tanisheesh/FuzzLoad/proxy-go/pkg/fuzzload"
)

proxy, err := fuzzload.NewProxy(fuzzload.Config{
    Algorithm:  fuzzload.AlgoFuzzLoad,
    AdminToken: os.Getenv("FUZZLOAD_ADMIN_TOKEN"),
    Upstreams: []fuzzload.UpstreamSpec{
        {ID: "worker-a", URL: "http://10.0.1.11:8080", CapacityCores: 4},
        {ID: "worker-b", URL: "http://10.0.1.12:8080", CapacityCores: 2},
    },
})
if err != nil {
    log.Fatal(err)
}
proxy.StartAutoControlLoop(context.Background(), fuzzload.DefaultAdaptiveConfig())
log.Fatal(http.ListenAndServe(":8080", proxy.ControlMux())) // routing: 0 allocs/op`,
  },
  cli: {
    label: "CLI GATEWAY",
    code: `# 1. Start Go Data Plane Proxy (standalone pure-Go or Python-coupled)
go install github.com/tanisheesh/FuzzLoad/proxy-go/cmd/fuzzload-proxy@v1.1.0
fuzzload-proxy --port 8080 --upstreams "http://10.0.1.11:8080,http://10.0.1.12:8080" --standalone-auto

# 2. Or run Python ANFIS+GP Control Plane, live prober & 5-policy benchmark
pip install -e ./backend
fuzzload start --port 8000 --policy fuzzload
fuzzload probe --urls "https://httpbin.org/get,https://httpbin.org/delay/1"
fuzzload bench`,
  },
  sdk: {
    label: "PYTHON SDK",
    code: `from fuzzload import FuzzLoadRouter

router = FuzzLoadRouter(
    upstreams=[
        {"id": "worker-a", "url": "http://10.0.1.11:8080", "cores": 4.0},
        {"id": "worker-b", "url": "http://10.0.1.12:8080", "cores": 2.0},
        {"id": "worker-c", "url": "http://10.0.1.13:8080", "cores": 1.0},
    ]
)

target = router.select_upstream()                 # probabilistic ANFIS+GP pick
router.record_telemetry("worker-a", latency_ms=18.4, cpu=0.31, mem=0.28)
result = router.forward_request("/health")        # live HTTP forward + auto-adapt`,
  },
  docker: {
    label: "DOCKER COMPOSE",
    code: `git clone https://github.com/tanisheesh/FuzzLoad.git
cd FuzzLoad
docker compose up -d --build

# Send traffic through Go Data Plane (:8080) & inspect Prometheus /metrics
curl -i http://localhost:8080/work
curl -s http://localhost:8080/metrics | grep fuzzload_node_routing_weight`,
  },
};

type TabKey = keyof typeof QUICKSTART_TABS;
const TAB_KEYS: TabKey[] = ["gosdk", "cli", "sdk", "docker"];

export function QuickstartTabs() {
  const [activeTab, setActiveTab] = useState<TabKey>("gosdk");
  const [copyLabel, setCopyLabel] = useState("COPY");

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(QUICKSTART_TABS[activeTab].code);
      setCopyLabel("COPIED");
    } catch {
      setCopyLabel("BLOCKED");
    }
    setTimeout(() => setCopyLabel("COPY"), 1600);
  };

  return (
    <>
      <div className="grid grid-cols-2 sm:grid-cols-4 border border-[#222220] mb-4">
        {TAB_KEYS.map((k) => (
          <button
            key={k}
            type="button"
            aria-pressed={activeTab === k}
            onClick={() => setActiveTab(k)}
            className={`py-2.5 px-1 font-mono text-[10px] sm:text-xs font-bold tracking-wider border-r border-[#222220] last:border-r-0 cursor-pointer truncate ${
              activeTab === k
                ? "bg-[#ff5500] text-[#080808]"
                : "bg-[#0e0e0e] text-[#88857e] hover:text-[#f2efe9]"
            }`}
          >
            {QUICKSTART_TABS[k].label}
          </button>
        ))}
      </div>
      <div tabIndex={0} className="relative border border-[#222220] bg-[#0b0b0b] p-3.5 sm:p-4 font-mono text-[11px] sm:text-xs text-[#f2efe9] overflow-x-auto custom-scrollbar">
        <button
          type="button"
          onClick={handleCopy}
          className="float-right ml-2 mb-2 px-2.5 py-1 border border-[#3a3834] bg-[#151515] text-[10px] font-mono uppercase text-[#f2efe9] hover:border-[#ff5500] cursor-pointer"
        >
          {copyLabel}
        </button>
        <pre tabIndex={0} className="leading-relaxed overflow-x-auto custom-scrollbar">{QUICKSTART_TABS[activeTab].code}</pre>
      </div>
    </>
  );
}
