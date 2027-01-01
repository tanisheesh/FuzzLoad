import type { ChaosState, FuzzLoadClusterState } from "@/lib/fuzzload-engine";
import type { FaultType } from "@/lib/use-cluster-state";

const FAULTS: ReadonlyArray<{ type: keyof ChaosState; label: string; activeClass: string }> = [
  { type: "cpu_spike", label: "CPU SPIKE", activeClass: "bg-[#ffb300] text-[#080808] border-[#ffb300]" },
  { type: "mem_leak", label: "MEM LEAK", activeClass: "bg-[#ffb300] text-[#080808] border-[#ffb300]" },
  { type: "io_lag", label: "I/O LAG", activeClass: "bg-[#ffb300] text-[#080808] border-[#ffb300]" },
  { type: "offline", label: "KILL NODE", activeClass: "bg-[#ff2a2a] text-[#080808] border-[#ff2a2a]" },
];

interface WorkerPoolProps {
  state: FuzzLoadClusterState;
  onChaosToggle: (nodeId: string, faultType: FaultType, enabled: boolean) => void;
}

export function WorkerPool({ state, onChaosToggle }: WorkerPoolProps) {
  return (
    <section className="panel-frame">
      <div className="panel-header">
        <span>HETEROGENEOUS WORKER POOL // CHAOS FAULT INJECTION MATRIX</span>
        <span>BLENDING: λ={state.blending_lambda} ANFIS + {(1 - state.blending_lambda).toFixed(2)} GP</span>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-[#222220]">
        {state.nodes.map((node) => {
          const weightPct = Math.round(node.routing_weight * 100);
          const isDegraded = node.status === "degraded";
          const isOffline = node.status === "offline";
          return (
            <div key={node.node_id} className="p-4 sm:p-5 flex flex-col justify-between bg-[#0e0e0e] min-w-0">
              <div>
                <div className="flex items-start justify-between gap-2 mb-3">
                  <div className="min-w-0">
                    <div className="font-mono font-bold text-xs sm:text-sm text-[#f2efe9] truncate">
                      {node.name}
                    </div>
                    <div className="font-mono text-[10px] sm:text-[11px] text-[#88857e]">
                      :{node.port} · {node.capacity_cores}vCPU · {node.memory_gb}GB
                    </div>
                  </div>
                  <span
                    className={`font-mono text-[10px] uppercase px-2 py-0.5 border font-bold shrink-0 ${
                      isOffline
                        ? "border-[#ff2a2a] text-[#ff2a2a]"
                        : isDegraded
                        ? "border-[#ffb300] text-[#ffb300]"
                        : "border-[#00e676] text-[#00e676]"
                    }`}
                  >
                    {node.status}
                  </span>
                </div>
                <div className="my-3.5 sm:my-4">
                  <div className="flex items-center justify-between font-mono text-xs mb-1.5">
                    <span className="text-[#88857e]">ROUTING SHARE (P_i)</span>
                    <span className="text-base sm:text-lg font-bold text-[#ff5500]">{weightPct}%</span>
                  </div>
                  <div className="w-full h-3 bg-[#1a1a18] border border-[#222220]">
                    <div
                      className={`h-full transition-all duration-300 ${
                        isOffline
                          ? "bg-[#ff2a2a]"
                          : isDegraded
                          ? "bg-[#ffb300]"
                          : "bg-[#ff5500]"
                      }`}
                      style={{ width: `${Math.min(100, weightPct)}%` }}
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2.5 pt-3 border-t border-[#222220] font-mono text-xs">
                  <div>
                    <span className="text-[10px] text-[#88857e] block">CPU / MEM</span>
                    <span className="text-[#f2efe9] font-bold">
                      {Math.round(node.cpu_usage * 100)}% / {Math.round(node.mem_usage * 100)}%
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] text-[#88857e] block">P95 LATENCY</span>
                    <span
                      className={
                        node.p95_latency_ms > 90
                          ? "text-[#ffb300] font-bold"
                          : "text-[#00e676] font-bold"
                      }
                    >
                      {node.p95_latency_ms.toFixed(1)} ms
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] text-[#88857e] block">ANFIS / GP</span>
                    <span className="text-[#f2efe9]">
                      {node.anfis_score.toFixed(0)} / {node.gp_score.toFixed(0)}
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] text-[#88857e] block">ACTIVE CONNS</span>
                    <span className="text-[#f2efe9]">{node.active_connections}</span>
                  </div>
                </div>
              </div>
              <div className="mt-4 sm:mt-5 pt-3 border-t border-[#222220] font-mono">
                <div className="flex items-center justify-between text-[10px] text-[#88857e] mb-2">
                  <span>INJECT FAULT:</span>
                  {(node.chaos.cpu_spike ||
                    node.chaos.mem_leak ||
                    node.chaos.io_lag ||
                    node.chaos.offline) && (
                    <button
                      onClick={() => onChaosToggle(node.node_id, "clear_all", true)}
                      className="text-[#ff5500] hover:underline cursor-pointer"
                    >
                      [RESET]
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {FAULTS.map(({ type, label, activeClass }) => {
                    const active = node.chaos[type];
                    return (
                      <button
                        key={type}
                        type="button"
                        aria-pressed={active}
                        aria-label={`${label} on ${node.name}`}
                        onClick={() => onChaosToggle(node.node_id, type, !active)}
                        className={`py-1.5 text-[10px] font-bold border cursor-pointer ${
                          active
                            ? activeClass
                            : "bg-[#151515] text-[#88857e] border-[#222220] hover:text-[#f2efe9]"
                        }`}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
