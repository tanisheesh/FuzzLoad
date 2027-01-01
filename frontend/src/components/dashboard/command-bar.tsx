import type { ExportFormat } from "@/lib/cluster-export";
import type { FuzzLoadClusterState } from "@/lib/fuzzload-engine";

const ALGORITHMS = [
  { id: "fuzzload", label: "FUZZLOAD (GP + ANFIS)" },
  { id: "anfis_only", label: "ANFIS NEURO-FUZZY ONLY" },
  { id: "weighted_round_robin", label: "WEIGHTED ROUND ROBIN" },
  { id: "least_connections", label: "LEAST CONNECTIONS" },
  { id: "round_robin", label: "ROUND ROBIN (STATIC)" },
];

const TRAFFIC_PROFILES = [
  { id: "sine_wave", label: "SINE WAVE WORKLOAD" },
  { id: "steady", label: "STEADY LOAD" },
  { id: "flash_crowd", label: "FLASH CROWD SPIKE" },
  { id: "chaos_burst", label: "CHAOS BURST" },
];

interface CommandBarProps {
  state: FuzzLoadClusterState;
  backendLive: boolean;
  isPaused: boolean;
  exportBanner: string | null;
  onAlgorithmChange: (algorithm: string) => void;
  onTrafficChange: (profile: string) => void;
  onEvolve: () => void;
  onExport: (format: ExportFormat) => void;
  onTogglePause: () => void;
}

export function CommandBar({
  state,
  backendLive,
  isPaused,
  exportBanner,
  onAlgorithmChange,
  onTrafficChange,
  onEvolve,
  onExport,
  onTogglePause,
}: CommandBarProps) {
  return (
    <div className="border-b border-[#222220] bg-[#0b0b0b]">
      <div className="max-w-[1400px] mx-auto px-3 sm:px-6 lg:px-8 py-3 flex flex-col lg:flex-row lg:items-center justify-between gap-3 font-mono text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="font-display font-black text-xl uppercase tracking-tight text-[#f2efe9] mr-1">
            Cluster Console
          </h1>
          <span className="px-2.5 py-1 border border-[#00e676] text-[#00e676] text-[10px] sm:text-[11px] font-bold">
            ● {backendLive ? "CONTROL PLANE: LIVE (:8000)" : "ENGINE: DIGITAL TWIN (500ms)"}
          </span>
          <span
            className={`px-2.5 py-1 border text-[10px] sm:text-[11px] font-bold ${
              backendLive && state.go_proxy_connected
                ? "border-[#00e676] bg-[#00e676]/10 text-[#00e676]"
                : "border-[#3a3834] text-[#88857e]"
            }`}
          >
            {backendLive && state.go_proxy_connected
              ? state.telemetry_source === "go_proxy_live"
                ? "DATA PLANE: GO PROXY (:8080) LIVE TRAFFIC"
                : "DATA PLANE: GO PROXY (:8080) COUPLED"
              : "DATA PLANE: SIMULATED CLUSTER"}
          </span>
          {exportBanner && (
            <span role="status" className="px-2.5 py-1 bg-[#ff5500] text-[#080808] font-bold text-[10px] sm:text-[11px]">
              {exportBanner}
            </span>
          )}
        </div>
        <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2">
          <div className="col-span-2 sm:col-span-1 flex items-center border border-[#3a3834] bg-[#111111] px-2.5 py-1.5 min-w-0">
            <span className="text-[#88857e] mr-2 shrink-0 text-[11px]">POLICY:</span>
            <select
              aria-label="Routing Policy"
              value={state.algorithm}
              onChange={(e) => onAlgorithmChange(e.target.value)}
              className="bg-transparent text-[#f2efe9] font-bold text-[11px] sm:text-xs cursor-pointer w-full truncate"
            >
              {ALGORITHMS.map((a) => (
                <option key={a.id} value={a.id} className="bg-[#0e0e0e] text-[#f2efe9]">
                  {a.label}
                </option>
              ))}
            </select>
          </div>
          <div className="col-span-2 sm:col-span-1 flex items-center border border-[#3a3834] bg-[#111111] px-2.5 py-1.5 min-w-0">
            <span className="text-[#88857e] mr-2 shrink-0 text-[11px]">LOAD:</span>
            <select
              aria-label="Traffic Profile"
              value={state.traffic_profile}
              onChange={(e) => onTrafficChange(e.target.value)}
              className="bg-transparent text-[#f2efe9] font-bold text-[11px] sm:text-xs cursor-pointer w-full truncate"
            >
              {TRAFFIC_PROFILES.map((p) => (
                <option key={p.id} value={p.id} className="bg-[#0e0e0e] text-[#f2efe9]">
                  {p.label}
                </option>
              ))}
            </select>
          </div>
          <button
            onClick={onEvolve}
            className="col-span-2 sm:col-span-1 brutal-btn brutal-btn-primary py-1.5! px-3!"
          >
            + EVOLVE GP (5 GEN)
          </button>
          <button onClick={() => onExport("csv")} className="brutal-btn py-1.5! px-3!">
            CSV
          </button>
          <button onClick={() => onExport("json")} className="brutal-btn py-1.5! px-3!">
            JSON
          </button>
          <button onClick={() => onExport("latex")} className="brutal-btn py-1.5! px-3!">
            LATEX
          </button>
          <button
            onClick={onTogglePause}
            className="brutal-btn py-1.5! px-3!"
          >
            {isPaused ? "▶ RESUME" : "❚❚ PAUSE"}
          </button>
        </div>
      </div>
    </div>
  );
}
