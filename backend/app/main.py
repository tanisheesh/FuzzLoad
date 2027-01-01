"""FastAPI Entrypoint for FuzzLoad AI Control Plane & Telemetry Streamer."""

from __future__ import annotations

import asyncio
import logging
import os
import time
from contextlib import asynccontextmanager
from datetime import datetime, timezone
from typing import Any

from fastapi import FastAPI, HTTPException, Response, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from app.cluster.simulator import FuzzLoadClusterController
from app.probing import ProxyProbeRequest, ProxyProbeResponse, UnsafeProbeUrlError, run_probe

CONTROL_LOOP_INTERVAL_SEC = 0.5
CONTROL_LOOP_STALE_SEC = 30.0

logger = logging.getLogger(__name__)
controller = FuzzLoadClusterController()
_last_tick_at = time.monotonic()


async def _control_plane_loop() -> None:
    """Background coroutine executing the 500ms ANFIS Fast Loop & 6s GP Slow Loop."""
    global _last_tick_at
    while True:
        try:
            # The tick does blocking HTTP and CPU work, so it must not run on the event loop.
            await asyncio.to_thread(controller.step_fast_loop, sync_go=True)
            _last_tick_at = time.monotonic()
        except Exception:
            logger.exception("control plane tick failed")
        await asyncio.sleep(CONTROL_LOOP_INTERVAL_SEC)


@asynccontextmanager
async def lifespan(_: FastAPI):
    task = asyncio.create_task(_control_plane_loop())
    try:
        yield
    finally:
        task.cancel()


app = FastAPI(
    title="FuzzLoad AI Control Plane API",
    description="Adaptive Web Server Load Balancing Using Genetic Programming and Neuro-Fuzzy Control",
    version="1.1",
    contact={"name": "Tanish Poddar", "url": "https://tanisheesh.in", "email": "hi@tanisheesh.in"},
    license_info={"name": "GPL-3.0", "url": "https://github.com/tanisheesh/FuzzLoad/blob/main/LICENSE"},
    lifespan=lifespan,
)

_cors_raw = os.getenv("CORS_ORIGINS", "http://localhost:3000,https://fuzzload.tanisheesh.in")
_allowed_origins = [o.strip() for o in _cors_raw.split(",") if o.strip()]

app.add_middleware(
    CORSMiddleware,
    allow_origins=_allowed_origins,
    allow_credentials=False,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["Content-Type", "Authorization"],
)


class AlgorithmUpdateRequest(BaseModel):
    algorithm: str = Field(..., description="Routing policy identifier")


class TrafficUpdateRequest(BaseModel):
    profile: str = Field(..., description="Traffic pattern profile")
    base_rps: int | None = Field(default=None, ge=60, le=1500)


class ChaosInjectRequest(BaseModel):
    node_id: str = Field(..., description="Target worker node ID")
    fault_type: str = Field(..., description="cpu_spike | mem_leak | io_lag | offline | clear_all")
    enabled: bool = Field(default=True)


class GPEvolveRequest(BaseModel):
    generations: int = Field(default=5, ge=1, le=20)


class HealthChecks(BaseModel):
    control_loop: str
    go_proxy: str


class HealthResponse(BaseModel):
    status: str
    service: str
    version: str
    uptime: int
    timestamp: str
    checks: HealthChecks
    algorithm: str
    anfis_epoch: int
    gp_generation: int
    go_proxy_connected: bool


@app.get(
    "/api/health",
    tags=["Health"],
    response_model=HealthResponse,
    responses={503: {"model": HealthResponse, "description": "The control loop has stopped ticking"}},
)
def get_health(response: Response) -> HealthResponse:
    """Liveness of the control loop. The Go proxy is optional, so its absence is reported but not fatal."""
    loop_ok = time.monotonic() - _last_tick_at < CONTROL_LOOP_STALE_SEC
    response.headers["Cache-Control"] = "no-store"
    if not loop_ok:
        response.status_code = 503
    return HealthResponse(
        status="ok" if loop_ok else "degraded",
        service="fuzzload-ai-control-plane",
        version=app.version,
        uptime=int(time.time() - controller.start_time),
        timestamp=datetime.now(timezone.utc).isoformat(),
        checks=HealthChecks(
            control_loop="ok" if loop_ok else "stalled",
            go_proxy="connected" if controller.go_proxy_connected else "digital_twin",
        ),
        algorithm=controller.algorithm,
        anfis_epoch=controller.anfis.epoch,
        gp_generation=controller.gp.generation,
        go_proxy_connected=controller.go_proxy_connected,
    )


@app.get("/api/state", tags=["Cluster"])
def get_state() -> dict[str, Any]:
    return controller.get_full_state()


@app.post("/api/config/algorithm", tags=["Control"])
def update_algorithm(req: AlgorithmUpdateRequest) -> dict[str, Any]:
    try:
        return controller.set_algorithm(req.algorithm)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@app.post("/api/config/traffic", tags=["Control"])
def update_traffic(req: TrafficUpdateRequest) -> dict[str, Any]:
    try:
        return controller.set_traffic_profile(req.profile, req.base_rps)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@app.post("/api/chaos/inject", tags=["Control"])
def inject_chaos(req: ChaosInjectRequest) -> dict[str, Any]:
    try:
        return controller.inject_chaos(req.node_id, req.fault_type, req.enabled)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@app.post("/api/gp/evolve", tags=["Control"])
def evolve_gp(req: GPEvolveRequest) -> dict[str, Any]:
    return controller.trigger_gp_evolution(req.generations)


@app.post("/api/benchmark/run", tags=["Benchmark"])
def run_benchmark() -> dict[str, Any]:
    results = controller.run_comparative_benchmark()
    return {"status": "completed", "benchmark": results}


@app.post("/api/proxy/probe", tags=["Probe"], response_model=ProxyProbeResponse)
def probe_upstreams(req: ProxyProbeRequest) -> ProxyProbeResponse:
    """Measure public HTTP(S) targets over DNS-pinned sockets and compute their routing share."""
    try:
        return run_probe(req, controller)
    except UnsafeProbeUrlError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@app.websocket("/ws/telemetry")
async def websocket_telemetry(ws: WebSocket) -> None:
    await ws.accept()
    try:
        while True:
            await ws.send_json(await asyncio.to_thread(controller.get_full_state))
            await asyncio.sleep(CONTROL_LOOP_INTERVAL_SEC)
    except WebSocketDisconnect:
        return
