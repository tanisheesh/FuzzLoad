"use client";

import { useState } from "react";
import { CommandBar } from "@/components/dashboard/command-bar";
import { GpBenchmark } from "@/components/dashboard/gp-benchmark";
import { KpiStrip } from "@/components/dashboard/kpi-strip";
import { LatencyCharts } from "@/components/dashboard/latency-charts";
import { SubsystemStrip } from "@/components/dashboard/subsystem-strip";
import { WorkerPool } from "@/components/dashboard/worker-pool";
import { exportCluster, type ExportFormat } from "@/lib/cluster-export";
import { useClusterState } from "@/lib/use-cluster-state";

export function DashboardConsole() {
  const cluster = useClusterState();
  const { state } = cluster;
  const [exportBanner, setExportBanner] = useState<string | null>(null);

  const handleExport = async (format: ExportFormat) => {
    setExportBanner(await exportCluster(state, format));
    setTimeout(() => setExportBanner(null), 2500);
  };

  const p95SavingPct = Math.round(
    ((state.summary.round_robin_p95_ms - state.summary.fuzzload_p95_ms) /
      Math.max(1, state.summary.round_robin_p95_ms)) *
      100
  );

  const degradedNodes = state.nodes.filter((n) => n.status !== "healthy");
  const onlineNodes = state.nodes.filter((n) => n.status !== "offline");
  const topNode = [...onlineNodes].sort((a, b) => b.routing_weight - a.routing_weight)[0] ?? state.nodes[0];

  const sreNarrative =
    onlineNodes.length === 0
      ? `[CRITICAL CIRCUIT BREAKER TRIPPED] All ${state.nodes.length} worker nodes are OFFLINE. McCulloch-Pitts safety gate inhibited all routing paths. Click [RESET] on at least one node to restore traffic.`
      : degradedNodes.length > 0
      ? `[FAULT DETECTED] ${degradedNodes
          .map((n) =>
            n.status === "offline"
              ? `${n.name} OFFLINE (M-P Gate=0, Share=0%)`
              : `${n.name} P95=${n.p95_latency_ms.toFixed(0)}ms (Share=${(n.routing_weight * 100).toFixed(0)}%)`
          )
          .join(", ")}. ANFIS Rule #6 & #12 + BAM recall shifted ${Math.round(
          topNode.routing_weight * 100
        )}% load to ${topNode.name}.`
      : `[NOMINAL] All ${state.nodes.length} heterogeneous nodes within SLA at ${state.current_rps} RPS. ${
          topNode.name
        } carries ${Math.round(topNode.routing_weight * 100)}% share via ANFIS Epoch #${
          state.anfis.epoch
        } + GP Gen #${state.gp.generation}. Cluster P95 = ${state.summary.active_p95_ms.toFixed(
          1
        )}ms (${p95SavingPct > 0 ? "-" : "+"}${Math.abs(p95SavingPct)}% vs Round Robin).`;

  return (
    <>
      <CommandBar
        state={state}
        backendLive={cluster.backendLive}
        isPaused={cluster.isPaused}
        exportBanner={exportBanner}
        onAlgorithmChange={cluster.setAlgorithm}
        onTrafficChange={cluster.setTraffic}
        onEvolve={cluster.evolveGP}
        onExport={handleExport}
        onTogglePause={cluster.togglePause}
      />

      <main className="flex-1 max-w-[1400px] w-full mx-auto px-3 sm:px-6 lg:px-8 pt-5 sm:pt-6 space-y-5 sm:space-y-6">
        <div
          className={`border p-3 sm:p-3.5 font-mono text-[11px] sm:text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2 sm:gap-4 ${
            degradedNodes.length > 0
              ? "border-[#ffb300] bg-[#ffb300]/10 text-[#ffb300]"
              : "border-[#222220] bg-[#0e0e0e] text-[#f2efe9]"
          }`}
        >
          <span className="leading-relaxed break-words">{sreNarrative}</span>
          <span className="text-[#88857e] shrink-0 text-[10px] sm:text-xs">TICK #{state.tick}</span>
        </div>

        <KpiStrip
          state={state}
          p95SavingPct={p95SavingPct}
          onBaseRpsChange={(baseRps) => cluster.setTraffic(state.traffic_profile, baseRps)}
        />
        <WorkerPool state={state} onChaosToggle={cluster.toggleChaos} />
        <LatencyCharts state={state} />
        <GpBenchmark state={state} />
        <SubsystemStrip state={state} />
      </main>
    </>
  );
}
