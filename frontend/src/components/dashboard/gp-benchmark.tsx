import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { FuzzLoadClusterState, GPASTNode } from "@/lib/fuzzload-engine";

function ASTTreeVisualizer({ node, depth = 0 }: { node: GPASTNode; depth?: number }) {
  const borderStyle =
    node.type === "operator"
      ? "border-[#ff5500] text-[#ff5500] bg-[#151515]"
      : node.type === "variable"
      ? "border-[#00e676] text-[#00e676] bg-[#0b0b0b]"
      : "border-[#ffb300] text-[#ffb300] bg-[#0b0b0b]";

  return (
    <div className="flex flex-col items-center shrink-0">
      <div className={`px-2 sm:px-2.5 py-1 border text-[11px] sm:text-xs font-mono font-bold ${borderStyle}`}>
        {node.label}
      </div>
      {node.children && node.children.length > 0 && (
        <div className="flex items-start gap-2 sm:gap-3 mt-2.5 sm:mt-3 pt-2 border-t border-[#3a3834] relative">
          {node.children.map((child, idx) => (
            <ASTTreeVisualizer key={`${child.label}-${idx}-${depth}`} node={child} depth={depth + 1} />
          ))}
        </div>
      )}
    </div>
  );
}

export function GpBenchmark({ state }: { state: FuzzLoadClusterState }) {
  return (
    <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6">
      <div className="lg:col-span-7 panel-frame flex flex-col justify-between">
        <div className="panel-header">
          <span>GENETIC PROGRAMMING // EVOLVED SYMBOLIC SYNTAX TREE (AST)</span>
          <span>DEPTH: {state.gp.tree_depth} · NODES: {state.gp.tree_size}</span>
        </div>
        <div className="p-3.5 sm:p-5 space-y-4">
          <div tabIndex={0} className="p-3 border border-[#222220] bg-[#080808] font-mono text-[11px] sm:text-xs text-[#00e676] overflow-x-auto custom-scrollbar whitespace-nowrap">
            <span className="text-[#88857e]">Φ_GP(x) = </span>
            {state.gp.best_formula}
          </div>
          <div tabIndex={0} className="py-5 px-3 border border-[#222220] bg-[#0b0b0b] overflow-x-auto custom-scrollbar flex justify-start sm:justify-center">
            <ASTTreeVisualizer node={state.gp.ast_tree} />
          </div>
        </div>
        <div className="px-4 sm:px-5 py-3 border-t border-[#222220] font-mono text-[10px] sm:text-[11px] text-[#88857e] flex flex-wrap justify-between gap-2">
          <span>
            FLC-GA RULE MASK:{" "}
            <strong className="text-[#ff5500]">
              {state.gp.rule_mask_bitstring ?? "111101111101"}
            </strong>{" "}
            ({state.gp.last_operator ?? "INVERSION + BITWISE_XOVER"})
          </span>
          <span>OPS: +, -, *, DIV, MIN, MAX, EXP, SQRT, SQ</span>
        </div>
      </div>
      <div className="lg:col-span-5 panel-frame flex flex-col justify-between">
        <div className="panel-header">
          <span>MODELLED BENCHMARK (5 POLICIES)</span>
          <span>480 RPS + NODE-2 FAULT</span>
        </div>
        <div className="p-3 sm:p-4 h-56 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={state.benchmark} layout="vertical">
              <CartesianGrid strokeDasharray="2 2" stroke="#222220" />
              <XAxis type="number" stroke="#88857e" fontSize={10} />
              <YAxis type="category" dataKey="label" stroke="#f2efe9" fontSize={9} width={115} />
              <Tooltip
                contentStyle={{
                  backgroundColor: "#0b0b0b",
                  borderColor: "#3a3834",
                  fontFamily: "var(--font-mono)",
                  fontSize: "11px",
                }}
              />
              <Bar dataKey="p50_latency_ms" name="P50 (ms)" fill="#88857e" />
              <Bar dataKey="p95_latency_ms" name="P95 (ms)" fill="#ff5500" />
            </BarChart>
          </ResponsiveContainer>
        </div>
        <div tabIndex={0} className="p-3.5 sm:p-4 border-t border-[#222220] overflow-x-auto custom-scrollbar">
          <table className="w-full min-w-[300px] text-left font-mono text-[11px] sm:text-xs border-collapse">
            <thead>
              <tr className="border-b border-[#222220] text-[#88857e] text-[10px]">
                <th className="py-1.5 pr-2">POLICY</th>
                <th className="py-1.5 px-2">P95</th>
                <th className="py-1.5 px-2">ERR%</th>
                <th className="py-1.5 pl-2">FAIRNESS</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#222220]">
              {state.benchmark.map((row) => (
                <tr
                  key={row.algorithm}
                  className={
                    row.algorithm === "fuzzload" ? "text-[#00e676] font-bold" : "text-[#f2efe9]"
                  }
                >
                  <td className="py-1.5 pr-2 whitespace-nowrap">{row.label}</td>
                  <td className="py-1.5 px-2 whitespace-nowrap">{row.p95_latency_ms}ms</td>
                  <td className="py-1.5 px-2 whitespace-nowrap">{row.error_rate_pct}%</td>
                  <td className="py-1.5 pl-2 whitespace-nowrap">{row.jains_fairness}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
