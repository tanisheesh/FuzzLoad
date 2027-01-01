"use client";

import { useEffect, useState } from "react";

type HealthState = "checking" | "ok" | "degraded";

const HEALTH_TIMEOUT_MS = 5000;

const STATUS_META: Record<HealthState, { dotClass: string; label: string }> = {
  checking: { dotClass: "bg-[#88857e]", label: "Checking status..." },
  ok: { dotClass: "bg-[#00e676]", label: "All Systems Functional" },
  degraded: { dotClass: "bg-[#ffb300]", label: "System Degraded" },
};

export function HealthStatus() {
  const [health, setHealth] = useState<HealthState>("checking");

  useEffect(() => {
    let mounted = true;
    fetch("/api/health", { cache: "no-store", signal: AbortSignal.timeout(HEALTH_TIMEOUT_MS) })
      .then((res) => mounted && setHealth(res.ok ? "ok" : "degraded"))
      .catch(() => mounted && setHealth("degraded"));
    return () => {
      mounted = false;
    };
  }, []);

  const { dotClass, label } = STATUS_META[health];
  return (
    <a href="/api/health" className="inline-flex items-center gap-2 hover:text-[#ff5500] transition">
      <span aria-hidden="true" className={`inline-block h-2 w-2 ${dotClass}`} />
      <span aria-live="polite">{label}</span>
    </a>
  );
}
