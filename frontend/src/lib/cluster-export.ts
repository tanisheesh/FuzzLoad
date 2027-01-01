import type { FuzzLoadClusterState } from "./fuzzload-engine.ts";

export type ExportFormat = "csv" | "json" | "latex";

function buildCsv(state: FuzzLoadClusterState): string {
  const header = "Algorithm,P50_ms,P95_ms,P99_ms,Throughput_RPS,Error_Pct,Jains_Fairness";
  const rows = state.benchmark.map(
    (b) =>
      `"${b.label}",${b.p50_latency_ms},${b.p95_latency_ms},${b.p99_latency_ms},${b.throughput_rps},${b.error_rate_pct},${b.jains_fairness}`,
  );
  return [header, ...rows].join("\n");
}

function buildJson(state: FuzzLoadClusterState): string {
  const payload = {
    exported_at: new Date().toISOString(),
    algorithm: state.algorithm,
    traffic_profile: state.traffic_profile,
    current_rps: state.current_rps,
    summary: state.summary,
    nodes: state.nodes,
    anfis: {
      epoch: state.anfis.epoch,
      current_loss: state.anfis.current_loss,
      centroid_defuzz_score: state.anfis.centroid_defuzz_score,
      active_rule_mask: state.anfis.active_rule_mask,
      rules: state.anfis.rules,
    },
    gp: {
      generation: state.gp.generation,
      best_fitness: state.gp.best_fitness,
      best_formula: state.gp.best_formula,
      rule_mask_bitstring: state.gp.rule_mask_bitstring,
      last_operator: state.gp.last_operator,
    },
    art_bam: state.art_bam,
    benchmark: state.benchmark,
  };
  return JSON.stringify(payload, null, 2);
}

function buildLatexTable(state: FuzzLoadClusterState): string {
return [
    "\\begin{table}[htbp]",
    "\\centering",
    "\\caption{Modelled comparison of FuzzLoad and classical load balancing policies}",
    "\\begin{tabular}{lccccc}",
    "\\hline",
    "\\textbf{Algorithm} & \\textbf{P50 (ms)} & \\textbf{P95 (ms)} & \\textbf{P99 (ms)} & \\textbf{Error (\\%)} & \\textbf{Jain's Index} \\\\",
    "\\hline",
    ...state.benchmark.map(
      (b) =>
        `${b.label} & ${b.p50_latency_ms} & ${b.p95_latency_ms} & ${b.p99_latency_ms} & ${b.error_rate_pct}\\% & ${b.jains_fairness} \\\\`
    ),
    "\\hline",
    "\\end{tabular}",
    "\\label{tab:fuzzload_results}",
    "\\end{table}",
  ].join("\n");
}

function download(content: string, type: string, filename: string): void {
  const url = URL.createObjectURL(new Blob([content], { type: `${type};charset=utf-8;` }));
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}

/** Exports the current snapshot and returns the status text to show the user. */
export async function exportCluster(state: FuzzLoadClusterState, format: ExportFormat): Promise<string> {
  const generation = state.gp.generation;
  if (format === "csv") {
    download(buildCsv(state), "text/csv", `fuzzload-benchmark-gen${generation}.csv`);
    return "EXPORTED CSV";
  }
  if (format === "json") {
    download(buildJson(state), "application/json", `fuzzload-telemetry-gen${generation}.json`);
    return "EXPORTED JSON";
  }
  try {
    await navigator.clipboard.writeText(buildLatexTable(state));
    return "COPIED IEEE LATEX TABLE";
  } catch {
    return "CLIPBOARD BLOCKED BY BROWSER";
  }
}
