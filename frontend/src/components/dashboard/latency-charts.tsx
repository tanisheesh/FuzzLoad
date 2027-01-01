import { useState } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { FuzzLoadClusterState } from "@/lib/fuzzload-engine";

const FEATURES = ["cpu", "latency", "memory", "connections"] as const;

export function LatencyCharts({ state }: { state: FuzzLoadClusterState }) {
  const [selectedFeature, setSelectedFeature] = useState<(typeof FEATURES)[number]>("cpu");

  return (
    <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6">
      <div className="lg:col-span-7 panel-frame">
        <div className="panel-header">
          <span>REALTIME P95 TAIL LATENCY (ms) // FUZZLOAD VS STATIC BASELINES</span>
          <span>WINDOW: 45 TICKS</span>
        </div>
        <div className="p-3 sm:p-5 h-64 sm:h-80 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={state.metrics_history}>
              <CartesianGrid strokeDasharray="2 2" stroke="#222220" />
              <XAxis dataKey="timestamp" stroke="#88857e" fontSize={10} />
              <YAxis stroke="#88857e" fontSize={10} width={38} />
              <Tooltip
                contentStyle={{
                  backgroundColor: "#0b0b0b",
                  borderColor: "#3a3834",
                  fontFamily: "var(--font-mono)",
                  fontSize: "11px",
                }}
              />
              <Legend wrapperStyle={{ fontFamily: "var(--font-mono)", fontSize: "10px" }} />
              <Area
                type="monotone"
                dataKey="round_robin_p95_ms"
                name="ROUND ROBIN"
                stroke="#ff2a2a"
                fill="none"
                strokeWidth={2}
                strokeDasharray="4 4"
                isAnimationActive={false}
              />
              <Area
                type="monotone"
                dataKey="least_conn_p95_ms"
                name="LEAST CONNS"
                stroke="#ffb300"
                fill="none"
                strokeWidth={2}
                isAnimationActive={false}
              />
              <Area
                type="monotone"
                dataKey="fuzzload_p95_ms"
                name="FUZZLOAD (GP+ANFIS)"
                stroke="#00e676"
                fill="rgba(0, 230, 118, 0.12)"
                strokeWidth={2.5}
                isAnimationActive={false}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>
      <div className="lg:col-span-5 panel-frame flex flex-col justify-between">
        <div className="panel-header">
          <span>ANFIS LAYER-1 // GAUSSIAN MEMBERSHIP μ(x)</span>
          <div className="flex gap-1">
            {FEATURES.map((feat) => (
              <button
                key={feat}
                type="button"
                aria-pressed={selectedFeature === feat}
                onClick={() => setSelectedFeature(feat)}
                className={`px-2 py-0.5 font-mono text-[10px] uppercase cursor-pointer border ${
                  selectedFeature === feat
                    ? "bg-[#ff5500] text-[#080808] border-[#ff5500] font-bold"
                    : "bg-[#151515] text-[#88857e] border-[#222220]"
                }`}
              >
                {feat.slice(0, 4)}
                <span className="sr-only">{feat.slice(4)}</span>
              </button>
            ))}
          </div>
        </div>
        <div className="p-3 sm:p-4 h-52 sm:h-56 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={state.anfis.curves[selectedFeature] || []}>
              <CartesianGrid strokeDasharray="2 2" stroke="#222220" />
              <XAxis dataKey="x" stroke="#88857e" fontSize={10} />
              <YAxis stroke="#88857e" fontSize={10} domain={[0, 1]} width={32} />
              <Tooltip
                contentStyle={{
                  backgroundColor: "#0b0b0b",
                  borderColor: "#3a3834",
                  fontFamily: "var(--font-mono)",
                  fontSize: "11px",
                }}
              />
              <Legend wrapperStyle={{ fontFamily: "var(--font-mono)", fontSize: "10px" }} />
              <Line type="monotone" dataKey="low" name="μ_LOW" stroke="#00e676" strokeWidth={2} dot={false} isAnimationActive={false} />
              <Line type="monotone" dataKey="medium" name="μ_MED" stroke="#ffb300" strokeWidth={2} dot={false} isAnimationActive={false} />
              <Line type="monotone" dataKey="high" name="μ_HIGH" stroke="#ff2a2a" strokeWidth={2} dot={false} isAnimationActive={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>
        <div className="p-3.5 sm:p-4 border-t border-[#222220] font-mono text-[11px] space-y-1.5">
          <div className="text-[10px] text-[#88857e] uppercase">
            ACTIVE TAKAGI-SUGENO RULE FIRING STRENGTHS (LAYER 2 &amp; 3)
          </div>
          {state.anfis.rules.slice(0, 3).map((r) => (
            <div key={r.rule_id} className="flex items-center justify-between gap-2">
              <span className="text-[#f2efe9] truncate text-[10px] sm:text-[11px]">
                {r.description}
              </span>
              <span className="text-[#ff5500] font-bold shrink-0">
                w̄={r.firing_strength.toFixed(3)}
              </span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
