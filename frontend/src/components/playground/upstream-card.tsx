import type { Measurement, Upstream } from "@/lib/gateway-config";

interface UpstreamCardProps {
  upstream: Upstream;
  measurement: Measurement | undefined;
  canRemove: boolean;
  onRemove: () => void;
}

function statusBadge(measurement: Measurement | undefined): { label: string; className: string } {
  if (!measurement) return { label: "READY", className: "border-[#3a3834] text-[#88857e]" };
  if (measurement.statusCode === 0) return { label: "UNREACHABLE", className: "border-[#ff2a2a] text-[#ff2a2a]" };
  const ok = measurement.statusCode < 400;
  return {
    label: `HTTP ${measurement.statusCode}`,
    className: ok ? "border-[#00e676] text-[#00e676]" : "border-[#ffb300] text-[#ffb300]",
  };
}

export function UpstreamCard({ upstream, measurement, canRemove, onRemove }: UpstreamCardProps) {
  const badge = statusBadge(measurement);

  return (
    <div className="panel-frame p-4 sm:p-5 space-y-3 font-mono">
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2 sm:gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-bold text-xs sm:text-sm text-[#f2efe9]">{upstream.name}</span>
            <span className="text-[10px] px-1.5 py-0.5 border border-[#3a3834] text-[#88857e]">
              {upstream.cores}vCPU
            </span>
            <span className={`text-[10px] px-1.5 py-0.5 border ${badge.className}`}>{badge.label}</span>
          </div>
          <div className="text-[11px] sm:text-xs text-[#88857e] mt-1 break-all">
            {upstream.url}
          </div>
        </div>
        <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0 pt-1 sm:pt-0">
          <span className="text-base sm:text-lg font-bold text-[#ff5500]">
            {measurement ? `${measurement.assignedWeightPct}% SHARE` : "NOT PROBED"}
          </span>
          <button
            type="button"
            aria-label={`DEL ${upstream.name}`}
            disabled={!canRemove}
            onClick={onRemove}
            className="px-2 py-1 border border-[#3a3834] text-[10px] text-[#88857e] hover:border-[#ff2a2a] hover:text-[#ff2a2a] cursor-pointer disabled:cursor-not-allowed disabled:opacity-60"
          >
            DEL
          </button>
        </div>
      </div>
      <div className="w-full h-2.5 bg-[#151515] border border-[#222220]">
        <div
          className={`h-full transition-all duration-300 ${
            measurement?.status !== "probed"
              ? "bg-[#ffb300]"
              : "bg-[#00e676]"
          }`}
          style={{ width: `${measurement?.assignedWeightPct ?? 0}%` }}
        />
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-2 border-t border-[#222220] text-xs">
        <div>
          <span className="text-[10px] text-[#88857e] block">P50 LATENCY</span>
          <span className="text-[#f2efe9] font-bold">
            {measurement ? `${measurement.p50LatencyMs} ms` : "—"}
          </span>
        </div>
        <div>
          <span className="text-[10px] text-[#88857e] block">P95 LATENCY</span>
          <span
            className={`font-bold ${
              measurement && measurement.p95LatencyMs > 200 ? "text-[#ffb300]" : "text-[#00e676]"
            }`}
          >
            {measurement ? `${measurement.p95LatencyMs} ms` : "—"}
          </span>
        </div>
        <div>
          <span className="text-[10px] text-[#88857e] block">ANFIS SCORE</span>
          <span className="text-[#f2efe9]">{measurement ? `${measurement.anfisScore} / 100` : "—"}</span>
        </div>
        <div>
          <span className="text-[10px] text-[#88857e] block">GP SCORE</span>
          <span className="text-[#f2efe9]">{measurement ? `${measurement.gpScore} / 100` : "—"}</span>
        </div>
      </div>
    </div>
  );
}
