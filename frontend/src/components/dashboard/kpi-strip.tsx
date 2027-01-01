import type { FuzzLoadClusterState } from "@/lib/fuzzload-engine";

interface KpiStripProps {
  state: FuzzLoadClusterState;
  p95SavingPct: number;
  onBaseRpsChange: (baseRps: number) => void;
}

export function KpiStrip({ state, p95SavingPct, onBaseRpsChange }: KpiStripProps) {
  return (
    <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 border border-[#222220] bg-[#0e0e0e] divide-y sm:divide-y-0 sm:divide-x divide-[#222220]">
      <div className="p-4">
        <div className="font-mono text-[10px] text-[#88857e] uppercase">INGRESS TRAFFIC</div>
        <div className="font-display font-black text-3xl sm:text-4xl text-[#f2efe9] mt-1">
          {state.current_rps} RPS
        </div>
        <div className="mt-2 flex items-center gap-2">
          <input
            type="range"
            aria-label="Base Traffic RPS"
            min={120}
            max={1000}
            step={20}
            value={state.base_rps}
            onChange={(e) => onBaseRpsChange(Number(e.target.value))}
            className="w-full accent-[#ff5500] cursor-pointer"
          />
          <span className="font-mono text-[10px] text-[#88857e]">{state.base_rps}</span>
        </div>
      </div>
      <div className="p-4">
        <div className="font-mono text-[10px] text-[#88857e] uppercase">CLUSTER P95 LATENCY</div>
        <div className="font-display font-black text-3xl sm:text-4xl text-[#00e676] mt-1">
          {state.summary.active_p95_ms.toFixed(1)} ms
        </div>
        <div className="font-mono text-[11px] text-[#88857e] mt-1">
          {p95SavingPct > 0 ? `-${p95SavingPct}% VS ROUND ROBIN` : "BASELINE ACTIVE"}
        </div>
      </div>
      <div className="p-4">
        <div className="font-mono text-[10px] text-[#88857e] uppercase">ANFIS FAST LOOP</div>
        <div className="font-display font-black text-3xl sm:text-4xl text-[#f2efe9] mt-1">
          EPOCH #{state.anfis.epoch}
        </div>
        <div className="font-mono text-[11px] text-[#ff5500] mt-1">
          MSE LOSS: {state.anfis.current_loss.toFixed(4)}
        </div>
      </div>
      <div className="p-4">
        <div className="font-mono text-[10px] text-[#88857e] uppercase">GP SYMBOLIC LOOP</div>
        <div className="font-display font-black text-3xl sm:text-4xl text-[#f2efe9] mt-1">
          GEN #{state.gp.generation}
        </div>
        <div className="font-mono text-[11px] text-[#00e676] mt-1">
          FITNESS: {(state.gp.best_fitness * 100).toFixed(1)}%
        </div>
      </div>
      <div className="p-4 sm:col-span-2 lg:col-span-1">
        <div className="font-mono text-[10px] text-[#88857e] uppercase">JAIN&apos;S FAIRNESS</div>
        <div className="font-display font-black text-3xl sm:text-4xl text-[#f2efe9] mt-1">
          {state.summary.jains_fairness.toFixed(3)}
        </div>
        <div className="font-mono text-[11px] text-[#88857e] mt-1">
          CAPACITY-WEIGHTED INDEX
        </div>
      </div>
    </section>
  );
}
