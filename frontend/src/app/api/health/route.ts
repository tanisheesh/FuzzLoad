import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const startedAt = Date.now();

/** Liveness of the web app. The control plane is optional: the dashboard falls back to a Digital Twin. */
export function GET() {
  return NextResponse.json(
    {
      status: "ok",
      service: "fuzzload-dashboard",
      uptimeSeconds: Math.floor((Date.now() - startedAt) / 1000),
      timestamp: new Date().toISOString(),
      checks: { app: "ok" },
    },
    { headers: { "Cache-Control": "no-store, max-age=0" } },
  );
}
