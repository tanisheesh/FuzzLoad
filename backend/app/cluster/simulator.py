"""Heterogeneous Cluster Coordinator, Digital Twin Replay Buffer & Benchmark Suite."""

from __future__ import annotations

import json
import logging
import math
import os
import random
import threading
import time
import urllib.request
from collections.abc import Callable
from dataclasses import dataclass, field
from functools import wraps
from typing import Any, Concatenate, ParamSpec, TypeVar
from urllib.parse import urlparse

from app.ai_engine.anfis import TakagiSugenoANFIS
from app.ai_engine.art_bam_memory import (
    AdaptiveResonanceART1,
    AdaptiveResonanceART2,
    ExponentialBAMAssociativeMemory,
)
from app.ai_engine.gp_optimizer import GeneticProgrammingOptimizer

logger = logging.getLogger(__name__)

VALID_ALGORITHMS = (
    "fuzzload",
    "anfis_only",
    "weighted_round_robin",
    "least_connections",
    "round_robin",
)

VALID_TRAFFIC_PROFILES = (
    "steady",
    "sine_wave",
    "flash_crowd",
    "chaos_burst",
)


VALID_FAULT_TYPES = ("cpu_spike", "mem_leak", "io_lag", "offline")

P = ParamSpec("P")
R = TypeVar("R")


def _env_number(name: str, default: float) -> float:
    """Read a numeric env var, treating an unset, empty or invalid value as the default."""
    raw = os.getenv(name, "").strip()
    if not raw:
        return default
    try:
        value = float(raw)
    except ValueError:
        value = math.nan
    if not math.isfinite(value):
        logger.warning("Ignoring invalid %s=%r, using %s", name, raw, default)
        return default
    return value


def _locked(
    method: Callable[Concatenate[FuzzLoadClusterController, P], R],
) -> Callable[Concatenate[FuzzLoadClusterController, P], R]:
    """Serialize controller access between the control loop and API worker threads."""

    @wraps(method)
    def wrapper(self: FuzzLoadClusterController, /, *args: P.args, **kwargs: P.kwargs) -> R:
        with self.lock:
            return method(self, *args, **kwargs)

    return wrapper


def _clip(val: float, low: float, high: float) -> float:
    return max(low, min(high, val))


@dataclass
class ChaosConfig:
    cpu_spike: bool = False
    mem_leak: bool = False
    io_lag: bool = False
    offline: bool = False

    def to_dict(self) -> dict[str, bool]:
        return {
            "cpu_spike": self.cpu_spike,
            "mem_leak": self.mem_leak,
            "io_lag": self.io_lag,
            "offline": self.offline,
        }


@dataclass
class ServerNodeState:
    node_id: str
    name: str
    port: int
    capacity_cores: float
    memory_gb: float
    static_weight: int
    cpu_usage: float = 0.18
    mem_usage: float = 0.24
    active_connections: int = 8
    p50_latency_ms: float = 19.0
    p95_latency_ms: float = 29.0
    p99_latency_ms: float = 36.0
    error_rate: float = 0.0
    routing_weight: float = 0.25
    anfis_score: float = 75.0
    gp_score: float = 75.0
    requests_served: int = 0
    chaos: ChaosConfig = field(default_factory=ChaosConfig)

    def to_dict(self) -> dict[str, Any]:
        return {
            "node_id": self.node_id,
            "name": self.name,
            "port": self.port,
            "capacity_cores": self.capacity_cores,
            "memory_gb": self.memory_gb,
            "static_weight": self.static_weight,
            "cpu_usage": round(self.cpu_usage, 4),
            "mem_usage": round(self.mem_usage, 4),
            "active_connections": int(self.active_connections),
            "p50_latency_ms": round(self.p50_latency_ms, 2),
            "p95_latency_ms": round(self.p95_latency_ms, 2),
            "p99_latency_ms": round(self.p99_latency_ms, 2),
            "error_rate": round(self.error_rate, 4),
            "routing_weight": round(self.routing_weight, 4),
            "anfis_score": round(self.anfis_score, 2),
            "gp_score": round(self.gp_score, 2),
            "requests_served": int(self.requests_served),
            "status": "offline"
            if self.chaos.offline
            else (
                "degraded"
                if (
                    self.chaos.cpu_spike
                    or self.chaos.mem_leak
                    or self.chaos.io_lag
                    or self.p95_latency_ms > 110.0
                )
                else "healthy"
            ),
            "chaos": self.chaos.to_dict(),
        }


class FuzzLoadClusterController:
    """Orchestrates the Fast Loop (ANFIS 500ms) and Slow Loop (GP 6s) with the Data Plane."""

    def __init__(self) -> None:
        self.lock = threading.RLock()
        self.anfis = TakagiSugenoANFIS(
            learning_rate=_env_number("ANFIS_LEARNING_RATE", 0.015),
            sla_target_ms=_env_number("ANFIS_SLA_TARGET_MS", 85.0),
        )
        self.gp = GeneticProgrammingOptimizer(
            population_size=int(_env_number("GP_POPULATION_SIZE", 36)),
            max_depth=4,
        )
        self.art1 = AdaptiveResonanceART1(num_features=4, vigilance=0.70)
        self.art2 = AdaptiveResonanceART2(vigilance=0.86, learning_rate=0.18)
        self.bam = ExponentialBAMAssociativeMemory(gamma=2.4)
        self.last_art_bam_state: dict[str, Any] = {}
        self.blending_lambda = _clip(_env_number("GP_BLENDING_LAMBDA", 0.58), 0.0, 1.0)
        env_policy = os.getenv("FUZZLOAD_POLICY", "fuzzload").strip()
        self.algorithm: str = env_policy if env_policy in VALID_ALGORITHMS else "fuzzload"
        self.traffic_profile: str = "sine_wave"
        self.base_rps: int = 420
        self.current_rps: int = 420
        self.tick_count: int = 0
        self.start_time: float = time.time()
        self.go_proxy_url: str = os.getenv("GO_PROXY_URL", "").strip().rstrip("/") or "http://127.0.0.1:8080"
        self.go_proxy_connected: bool = False
        self.telemetry_source: str = "digital_twin"

        self.nodes: list[ServerNodeState] = self._build_initial_nodes()

        self.replay_buffer: list[list[dict[str, float]]] = []
        self.metrics_history: list[dict[str, Any]] = []
        self.last_benchmark: list[dict[str, Any]] = []

        for _ in range(24):
            self.step_fast_loop(sync_go=False)
        self.last_benchmark = self.run_comparative_benchmark()

    def _build_initial_nodes(self) -> list[ServerNodeState]:
        """Initialize nodes from FUZZLOAD_UPSTREAMS env var if configured, else default 4-node cluster."""
        env_upstreams = os.getenv("FUZZLOAD_UPSTREAMS", "").strip()
        if not env_upstreams:
            return [
                ServerNodeState("node-1", "Node-1 (4c Compute)", 9001, 4.0, 16.0, 4, routing_weight=0.38),
                ServerNodeState("node-2", "Node-2 (2c General)", 9002, 2.0, 8.0, 2, routing_weight=0.24),
                ServerNodeState("node-3", "Node-3 (2c Memory)", 9003, 2.0, 16.0, 2, routing_weight=0.24),
                ServerNodeState("node-4", "Node-4 (1c Edge)", 9004, 1.0, 4.0, 1, routing_weight=0.14),
            ]

        urls = [u.strip() for u in env_upstreams.split(",") if u.strip()]
        env_weights = [w.strip() for w in os.getenv("FUZZLOAD_WEIGHTS", "").split(",") if w.strip()]
        parsed_w: list[float] = []
        for w_str in env_weights:
            try:
                parsed_w.append(max(0.01, float(w_str)))
            except ValueError:
                logger.warning("Ignoring invalid FUZZLOAD_WEIGHTS entry: %r", w_str)

        nodes: list[ServerNodeState] = []
        default_w = round(1.0 / max(1, len(urls)), 4)
        min_parsed_w = min(parsed_w) if parsed_w else 1.0
        for idx, raw_url in enumerate(urls):
            port = 80
            display_host = f"upstream-{idx + 1}"
            try:
                p_url = urlparse(raw_url)
                if p_url.port:
                    port = p_url.port
                elif p_url.scheme == "https":
                    port = 443
                # Build display label strictly from hostname + port (never leak credentials or query strings)
                if p_url.hostname:
                    display_host = f"{p_url.hostname}:{port}" if p_url.port else p_url.hostname
            except ValueError:
                port = 9001 + idx

            raw_weight = parsed_w[idx] if idx < len(parsed_w) else default_w
            static_w = max(1, int(round(raw_weight / max(min_parsed_w, 1e-6)))) if parsed_w else 2
            nodes.append(
                ServerNodeState(
                    node_id=f"node-{idx + 1}",
                    name=f"Node-{idx + 1} ({display_host})",
                    port=port,
                    capacity_cores=2.0,
                    memory_gb=8.0,
                    static_weight=static_w,
                    routing_weight=raw_weight,
                )
            )
        w_sum = sum(n.routing_weight for n in nodes) or 1.0
        for n in nodes:
            n.routing_weight = round(n.routing_weight / w_sum, 4)
        return nodes

    def _pull_telemetry_from_go_proxy(self) -> bool:
        """Pull live per-node socket telemetry from the Go Data Plane Proxy (GET /api/telemetry)."""
        req = urllib.request.Request(f"{self.go_proxy_url}/api/telemetry", method="GET")
        try:
            with urllib.request.urlopen(req, timeout=0.15) as resp:
                if resp.status != 200:
                    self.go_proxy_connected = False
                    self.telemetry_source = "digital_twin"
                    return False
                payload = json.loads(resp.read().decode("utf-8"))
        except Exception:
            self.go_proxy_connected = False
            self.telemetry_source = "digital_twin"
            return False

        go_nodes = payload.get("nodes") or []
        by_id = {str(item.get("node_id")): item for item in go_nodes}
        has_live_traffic = any(int(item.get("requests_served", 0)) > 0 for item in go_nodes)

        for n in self.nodes:
            src = by_id.get(n.node_id)
            if not src:
                continue
            if has_live_traffic:
                n.active_connections = int(src.get("active_connections", n.active_connections))
                n.requests_served = int(src.get("requests_served", n.requests_served))
                n.cpu_usage = _clip(float(src.get("cpu_usage", n.cpu_usage)), 0.0, 0.99)
                n.mem_usage = _clip(float(src.get("mem_usage", n.mem_usage)), 0.0, 0.99)
                p50 = float(src.get("p50_latency_ms", n.p50_latency_ms))
                p95 = float(src.get("p95_latency_ms", n.p95_latency_ms))
                p99 = float(src.get("p99_latency_ms", n.p99_latency_ms))
                if p50 > 0:
                    n.p50_latency_ms = p50
                if p95 > 0:
                    n.p95_latency_ms = p95
                if p99 > 0:
                    n.p99_latency_ms = p99
                n.error_rate = _clip(float(src.get("error_rate", n.error_rate)), 0.0, 1.0)
                if src.get("circuit_breaker_open"):
                    n.error_rate = max(n.error_rate, 0.50)

        self.go_proxy_connected = True
        self.telemetry_source = "go_proxy_live" if has_live_traffic else "go_proxy_coupled"
        return has_live_traffic

    def _go_admin_headers(self) -> dict[str, str]:
        headers = {"Content-Type": "application/json"}
        token = os.getenv("FUZZLOAD_ADMIN_TOKEN", "").strip()
        if token:
            headers["Authorization"] = f"Bearer {token}"
        return headers

    def _sync_chaos_to_go_proxy(self, node: ServerNodeState) -> None:
        """Forward node chaos fault injection directly to the Go Data Plane Proxy (POST /api/chaos)."""
        payload = json.dumps(
            {
                "node_id": node.node_id,
                "chaos": node.chaos.to_dict(),
            }
        ).encode("utf-8")
        req = urllib.request.Request(
            f"{self.go_proxy_url}/api/chaos",
            data=payload,
            headers=self._go_admin_headers(),
            method="POST",
        )
        try:
            with urllib.request.urlopen(req, timeout=0.15) as resp:
                if resp.status == 200:
                    self.go_proxy_connected = True
        except Exception as exc:
            self.go_proxy_connected = False
            logger.debug("Go proxy chaos sync skipped (offline): %s", exc)

    def _compute_incoming_rps(self) -> int:
        t = self.tick_count * 0.5
        if self.traffic_profile == "steady":
            jitter = random.uniform(-18.0, 18.0)
            return max(60, int(self.base_rps + jitter))
        if self.traffic_profile == "sine_wave":
            wave = math.sin(t * 0.35) * (self.base_rps * 0.38)
            return max(80, int(self.base_rps + wave + random.uniform(-15, 15)))
        if self.traffic_profile == "flash_crowd":
            burst = (self.base_rps * 0.85) if (int(t) % 18 < 6) else 0.0
            return max(100, int(self.base_rps + burst + random.uniform(-20, 25)))
        spike = (self.base_rps * 1.1) if random.random() < 0.28 else (math.cos(t * 0.6) * 140.0)
        return max(100, int(self.base_rps + spike))

    def _compute_policy_weights(
        self,
        algorithm: str,
        anfis_scores: list[float],
        gp_scores: list[float],
    ) -> list[float]:
        healthy_mask = [0.0 if n.chaos.offline else 1.0 for n in self.nodes]
        if sum(healthy_mask) == 0:
            healthy_mask = [1.0 for _ in self.nodes]

        if algorithm == "round_robin":
            raw = [1.0 * m for m in healthy_mask]
        elif algorithm == "weighted_round_robin":
            raw = [float(n.static_weight) * m for n, m in zip(self.nodes, healthy_mask)]
        elif algorithm == "least_connections":
            raw = [
                (1.0 / max(1.0, float(n.active_connections) + 3.0)) * m
                for n, m in zip(self.nodes, healthy_mask)
            ]
        elif algorithm == "anfis_only":
            raw = [(s ** 1.65) * m for s, m in zip(anfis_scores, healthy_mask)]
        else:
            lam = self.blending_lambda
            raw = []
            for n, a_sc, g_sc, m in zip(self.nodes, anfis_scores, gp_scores, healthy_mask):
                combined = lam * a_sc + (1.0 - lam) * g_sc
                cap_factor = math.sqrt(n.capacity_cores / 2.0)
                raw.append(((combined ** 1.85) * cap_factor) * m)

        total = sum(raw) + 1e-9
        return [w / total for w in raw]

    @_locked
    def step_fast_loop(self, sync_go: bool = True) -> dict[str, Any]:
        """Execute one 500ms ANFIS fast control loop tick."""
        self.tick_count += 1
        self.current_rps = self._compute_incoming_rps()
        live_go_telemetry = self._pull_telemetry_from_go_proxy() if sync_go else False

        node_vectors: list[list[float]] = []
        node_envs: list[dict[str, float]] = []
        observed_lats: list[float] = []

        for n in self.nodes:
            norm_lat = min(1.0, n.p95_latency_ms / 240.0)
            norm_conn = min(1.0, n.active_connections / 120.0)
            vec = [float(n.cpu_usage), float(n.mem_usage), float(norm_lat), float(norm_conn)]
            node_vectors.append(vec)
            observed_lats.append(n.p95_latency_ms)
            node_envs.append(
                {
                    "CPU": float(n.cpu_usage),
                    "MEM": float(n.mem_usage),
                    "LAT": float(norm_lat),
                    "CONN": float(norm_conn),
                    "ERR": float(n.error_rate),
                    "CAP": float(n.capacity_cores),
                }
            )

        self.replay_buffer.append(node_envs)
        if len(self.replay_buffer) > 120:
            self.replay_buffer = self.replay_buffer[-120:]

        anfis_scores = self.anfis.step_online_learning(node_vectors, observed_lats)
        gp_scores = self.gp.score_nodes(node_envs)

        # ART1 Binary Signature + ART2 Continuous Regime Clustering + Exponential BAM Recall
        mean_cpu = sum(v[0] for v in node_vectors) / len(node_vectors)
        mean_mem = sum(v[1] for v in node_vectors) / len(node_vectors)
        mean_lat = sum(v[2] for v in node_vectors) / len(node_vectors)
        mean_conn = sum(v[3] for v in node_vectors) / len(node_vectors)
        binary_fault_sig = [
            1 if any(n.cpu_usage > 0.78 or n.chaos.cpu_spike for n in self.nodes) else 0,
            1 if any(n.mem_usage > 0.78 or n.chaos.mem_leak for n in self.nodes) else 0,
            1 if any(n.p95_latency_ms > 95.0 or n.chaos.io_lag for n in self.nodes) else 0,
            1 if any(n.error_rate > 0.02 or n.chaos.offline for n in self.nodes) else 0,
        ]
        art1_res = self.art1.classify_binary_signature(binary_fault_sig)
        art2_res = self.art2.classify_and_learn([mean_cpu, mean_mem, mean_lat, mean_conn])
        stress_vec = [
            min(1.0, 0.5 * n.cpu_usage + 0.5 * (n.p95_latency_ms / 220.0))
            for n in self.nodes
        ]
        use_bam = len(self.nodes) == 4
        if use_bam:
            bam_prior_weights, bam_resonance = self.bam.forward_heterocorrelator_recall(stress_vec)
        else:
            bam_prior_weights, bam_resonance = [], 0.0
        self.last_art_bam_state = {
            "art1": art1_res,
            "art2": art2_res,
            "bam_prior_weights": bam_prior_weights,
            "bam_resonance": bam_resonance,
            "bam_stored_pairs": len(self.bam.memory_pairs),
            "bam_active": use_bam,
        }

        for n, a_sc, g_sc in zip(self.nodes, anfis_scores, gp_scores):
            n.anfis_score = a_sc
            n.gp_score = g_sc

        target_weights = self._compute_policy_weights(self.algorithm, anfis_scores, gp_scores)
        if self.algorithm == "fuzzload" and use_bam and len(bam_prior_weights) == len(target_weights):
            # Blend 85% ANFIS+GP weights with 15% Exponential BAM recalled prior
            target_weights = [
                0.85 * tw + 0.15 * bw
                for tw, bw in zip(target_weights, bam_prior_weights)
            ]
        ema_alpha = 0.48
        raw_smoothed = []
        for n, tw in zip(self.nodes, target_weights):
            if n.chaos.offline:
                raw_smoothed.append(0.0)
            else:
                raw_smoothed.append(ema_alpha * tw + (1.0 - ema_alpha) * n.routing_weight)
        s_tot = sum(raw_smoothed) + 1e-9
        final_weights = [w / s_tot for w in raw_smoothed]

        cluster_p95_weighted = 0.0
        cluster_p50_weighted = 0.0
        cluster_err_weighted = 0.0

        for n, w in zip(self.nodes, final_weights):
            n.routing_weight = w
            if n.chaos.offline:
                n.active_connections = 0
                n.cpu_usage = 0.0
                n.p50_latency_ms = 0.0
                n.p95_latency_ms = 0.0
                n.p99_latency_ms = 0.0
                n.error_rate = 1.0
                continue

            if live_go_telemetry:
                # Preserve real socket latency, connections, CPU/Mem & error metrics pulled from Go proxy
                cluster_p50_weighted += w * n.p50_latency_ms
                cluster_p95_weighted += w * n.p95_latency_ms
                cluster_err_weighted += w * n.error_rate
                continue

            node_rps = self.current_rps * w
            n.requests_served += int(max(1.0, node_rps * 0.5))

            capacity_rps = n.capacity_cores * 68.0
            utilization = node_rps / max(capacity_rps, 15.0)
            if n.chaos.cpu_spike:
                utilization += 0.62
            if n.chaos.io_lag:
                utilization += 0.35

            n.cpu_usage = _clip(0.10 + 0.72 * utilization + random.uniform(-0.02, 0.02), 0.05, 0.99)
            mem_base = 0.20 + (0.28 / math.sqrt(n.memory_gb / 4.0)) * utilization
            if n.chaos.mem_leak:
                mem_base += 0.52
            n.mem_usage = _clip(mem_base + random.uniform(-0.01, 0.015), 0.10, 0.99)

            n.active_connections = int(max(1, round(node_rps * (0.045 + 0.06 * (utilization ** 1.6)))))

            base_service_ms = 14.0 / math.sqrt(n.capacity_cores)
            queue_wait_ms = 12.0 * (utilization ** 2.35)
            chaos_penalty_ms = (
                (88.0 if n.chaos.cpu_spike else 0.0)
                + (125.0 if n.chaos.io_lag else 0.0)
                + (48.0 if n.chaos.mem_leak else 0.0)
            )
            jitter = random.uniform(-2.0, 2.5)
            n.p50_latency_ms = max(6.0, base_service_ms + queue_wait_ms * 0.65 + chaos_penalty_ms * 0.75 + jitter)
            n.p95_latency_ms = max(10.0, n.p50_latency_ms * 1.42 + queue_wait_ms * 0.55 + chaos_penalty_ms * 0.35)
            n.p99_latency_ms = max(14.0, n.p95_latency_ms * 1.28 + 8.0)

            over_thresh = max(0.0, utilization - 0.92)
            n.error_rate = _clip(over_thresh * 0.18 + (0.04 if n.chaos.mem_leak else 0.0), 0.0, 0.45)

            cluster_p50_weighted += w * n.p50_latency_ms
            cluster_p95_weighted += w * n.p95_latency_ms
            cluster_err_weighted += w * n.error_rate

        rr_weights = self._compute_policy_weights("round_robin", anfis_scores, gp_scores)
        rr_p95 = 0.0
        lc_weights = self._compute_policy_weights("least_connections", anfis_scores, gp_scores)
        lc_p95 = 0.0
        fuzzload_weights = self._compute_policy_weights("fuzzload", anfis_scores, gp_scores)
        fuzzload_p95 = 0.0

        for n, rw, lw, fw in zip(self.nodes, rr_weights, lc_weights, fuzzload_weights):
            if n.chaos.offline:
                continue
            cap_rps = n.capacity_cores * 68.0
            chaos_ms = (
                (88.0 if n.chaos.cpu_spike else 0.0)
                + (125.0 if n.chaos.io_lag else 0.0)
                + (48.0 if n.chaos.mem_leak else 0.0)
            )
            base_ms = 14.0 / math.sqrt(n.capacity_cores)

            u_rr = (self.current_rps * rw) / cap_rps + (0.62 if n.chaos.cpu_spike else 0.0)
            rr_p95 += rw * ((base_ms + 12.0 * (u_rr ** 2.35) * 0.65 + chaos_ms * 0.75) * 1.42 + chaos_ms * 0.35)

            u_lc = (self.current_rps * lw) / cap_rps + (0.62 if n.chaos.cpu_spike else 0.0)
            lc_p95 += lw * ((base_ms + 12.0 * (u_lc ** 2.35) * 0.65 + chaos_ms * 0.75) * 1.42 + chaos_ms * 0.35)

            u_fl = (self.current_rps * fw) / cap_rps + (0.62 if n.chaos.cpu_spike else 0.0)
            fuzzload_p95 += fw * ((base_ms + 12.0 * (u_fl ** 2.35) * 0.65 + chaos_ms * 0.75) * 1.42 + chaos_ms * 0.35)

        norm_loads = [
            (n.routing_weight / max(n.capacity_cores, 0.5))
            for n in self.nodes
            if not n.chaos.offline
        ]
        if norm_loads:
            sum_x = sum(norm_loads)
            sum_sq = sum(x * x for x in norm_loads)
            jains_index = (sum_x * sum_x) / (len(norm_loads) * sum_sq + 1e-9)
        else:
            jains_index = 1.0

        point = {
            "tick": self.tick_count,
            "timestamp": time.strftime("%H:%M:%S"),
            "rps": self.current_rps,
            "active_p50_ms": round(cluster_p50_weighted, 2),
            "active_p95_ms": round(cluster_p95_weighted, 2),
            "fuzzload_p95_ms": round(fuzzload_p95, 2),
            "round_robin_p95_ms": round(rr_p95, 2),
            "least_conn_p95_ms": round(lc_p95, 2),
            "error_rate_pct": round(cluster_err_weighted * 100.0, 2),
            "jains_fairness": round(float(jains_index), 4),
        }
        self.metrics_history.append(point)
        if len(self.metrics_history) > 45:
            self.metrics_history = self.metrics_history[-45:]

        if self.tick_count % 12 == 0:
            self.gp.evolve_generation(self.replay_buffer, generations=2)
            # Apply FLC-GA evolved 12-bit structural rule mask & BPN weight delta to ANFIS
            self.anfis.apply_ga_structural_tuning(
                self.gp.best_ga_chromosome.rule_bits,
                self.gp.best_ga_chromosome.bpn_weight_delta,
            )
            # Reinforce high-performing stress->weight mapping in 4-node Exponential BAM
            if use_bam:
                self.bam.encode_pattern_pair(stress_vec, final_weights, multiplicity=1.2)

        if sync_go:
            self._sync_weights_to_go_proxy()

        return self.get_full_state()

    def _sync_weights_to_go_proxy(self) -> None:
        """Push updated routing weights to the Go Data Plane Proxy if reachable."""
        payload = json.dumps(
            {
                "algorithm": self.algorithm,
                "weights": {n.node_id: round(n.routing_weight, 4) for n in self.nodes},
            }
        ).encode("utf-8")
        req = urllib.request.Request(
            f"{self.go_proxy_url}/api/weights",
            data=payload,
            headers=self._go_admin_headers(),
            method="POST",
        )
        try:
            with urllib.request.urlopen(req, timeout=0.12) as resp:
                self.go_proxy_connected = resp.status == 200
        except Exception:
            self.go_proxy_connected = False

    @_locked
    def set_algorithm(self, algorithm: str) -> dict[str, Any]:
        if algorithm not in VALID_ALGORITHMS:
            raise ValueError(f"Unsupported algorithm '{algorithm}'. Choose from {VALID_ALGORITHMS}")
        self.algorithm = algorithm
        return self.step_fast_loop(sync_go=True)

    @_locked
    def set_traffic_profile(self, profile: str, base_rps: int | None = None) -> dict[str, Any]:
        if profile not in VALID_TRAFFIC_PROFILES:
            raise ValueError(f"Unsupported traffic profile '{profile}'. Choose from {VALID_TRAFFIC_PROFILES}")
        self.traffic_profile = profile
        if base_rps is not None:
            self.base_rps = max(60, min(1500, int(base_rps)))
        return self.step_fast_loop(sync_go=True)

    @_locked
    def inject_chaos(self, node_id: str, fault_type: str, enabled: bool) -> dict[str, Any]:
        target = next((n for n in self.nodes if n.node_id == node_id), None)
        if target is None:
            raise ValueError(f"Unknown node_id '{node_id}'")
        if fault_type == "clear_all":
            target.chaos = ChaosConfig()
        elif fault_type in VALID_FAULT_TYPES:
            setattr(target.chaos, fault_type, bool(enabled))
        else:
            raise ValueError(f"Unknown fault_type '{fault_type}'")

        self._sync_chaos_to_go_proxy(target)
        self.step_fast_loop(sync_go=False)
        return self.step_fast_loop(sync_go=True)

    @_locked
    def trigger_gp_evolution(self, generations: int = 5) -> dict[str, Any]:
        generations = max(1, min(20, int(generations)))
        self.gp.evolve_generation(self.replay_buffer, generations=generations)
        self.anfis.apply_ga_structural_tuning(
            self.gp.best_ga_chromosome.rule_bits,
            self.gp.best_ga_chromosome.bpn_weight_delta,
        )
        return self.step_fast_loop(sync_go=True)

    @_locked
    def score_probe(self, cpu: float, norm_latency: float, error_rate: float, cores: float) -> tuple[float, float]:
        """Return the (ANFIS, GP) scores for one externally probed target."""
        anfis_score, _ = self.anfis.forward_single([cpu, 0.30, norm_latency, 0.25])
        gp_score = self.gp.score_nodes(
            [{"CPU": cpu, "MEM": 0.30, "LAT": norm_latency, "CONN": 0.25, "ERR": error_rate, "CAP": cores}]
        )[0]
        return anfis_score, gp_score

    @_locked
    def run_comparative_benchmark(self) -> list[dict[str, Any]]:
        """Evaluate the analytical queueing model for 5 policies under identical load + chaos.

        Each policy is represented by a fixed routing vector, so this compares modelled outcomes.
        It does not measure live traffic (see `bench/run_benchmark.py --live-go` for that).
        """
        results: list[dict[str, Any]] = []
        test_rps = 480.0
        node_caps = [4.0, 2.0, 2.0, 1.0]
        static_wts = [4.0, 2.0, 2.0, 1.0]
        chaos_cpu = [0.0, 0.58, 0.0, 0.15]
        chaos_io = [0.0, 0.35, 0.10, 0.20]

        policy_meta = [
            ("round_robin", "Round Robin (Static)", [0.25, 0.25, 0.25, 0.25]),
            ("least_connections", "Least Connections", [0.33, 0.21, 0.28, 0.18]),
            ("weighted_round_robin", "Weighted Round Robin", [w / sum(static_wts) for w in static_wts]),
            ("anfis_only", "ANFIS Neuro-Fuzzy Only", [0.46, 0.11, 0.33, 0.10]),
            ("fuzzload", "FuzzLoad (GP + ANFIS)", [0.51, 0.07, 0.35, 0.07]),
        ]

        for algo_id, label, weights in policy_meta:
            p50_sum = 0.0
            p95_sum = 0.0
            p99_sum = 0.0
            err_sum = 0.0
            norm_loads = []

            for idx, w in enumerate(weights):
                cap_rps = node_caps[idx] * 68.0
                u = (test_rps * w) / cap_rps + chaos_cpu[idx] + chaos_io[idx] * 0.5
                base_ms = 14.0 / math.sqrt(node_caps[idx])
                q_ms = 14.0 * (u ** 2.4)
                c_ms = chaos_cpu[idx] * 115.0 + chaos_io[idx] * 140.0

                node_p50 = base_ms + q_ms * 0.65 + c_ms * 0.70
                node_p95 = node_p50 * 1.44 + q_ms * 0.55 + c_ms * 0.35
                node_p99 = node_p95 * 1.29 + 9.0
                node_err = max(0.0, (u - 0.88) * 0.16)

                p50_sum += w * node_p50
                p95_sum += w * node_p95
                p99_sum += w * node_p99
                err_sum += w * node_err

                effective_cap = node_caps[idx] * (1.0 - 0.55 * chaos_cpu[idx] - 0.35 * chaos_io[idx])
                norm_loads.append(w / max(effective_cap, 0.4))

            sum_x = sum(norm_loads)
            sum_sq = sum(x * x for x in norm_loads)
            fairness = (sum_x * sum_x) / (len(norm_loads) * sum_sq + 1e-9)
            effective_throughput = test_rps * (1.0 - min(0.35, err_sum))

            results.append(
                {
                    "algorithm": algo_id,
                    "label": label,
                    "p50_latency_ms": round(p50_sum, 2),
                    "p95_latency_ms": round(p95_sum, 2),
                    "p99_latency_ms": round(p99_sum, 2),
                    "throughput_rps": round(effective_throughput, 1),
                    "error_rate_pct": round(err_sum * 100.0, 2),
                    "jains_fairness": round(fairness, 4),
                    "weights": [round(w, 3) for w in weights],
                }
            )

        self.last_benchmark = results
        return results

    @_locked
    def get_full_state(self) -> dict[str, Any]:
        latest_metric = self.metrics_history[-1] if self.metrics_history else {}
        return {
            "status": "ok",
            "uptime_sec": int(time.time() - self.start_time),
            "tick": self.tick_count,
            "algorithm": self.algorithm,
            "traffic_profile": self.traffic_profile,
            "base_rps": self.base_rps,
            "current_rps": self.current_rps,
            "blending_lambda": self.blending_lambda,
            "go_proxy_connected": self.go_proxy_connected,
            "telemetry_source": self.telemetry_source,
            "summary": latest_metric,
            "nodes": [n.to_dict() for n in self.nodes],
            "anfis": self.anfis.get_membership_curves(),
            "gp": self.gp.get_state(),
            "art_bam": self.last_art_bam_state,
            "metrics_history": self.metrics_history,
            "benchmark": self.last_benchmark,
        }
