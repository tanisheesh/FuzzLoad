"""FastAPI contract, health, SSRF boundary and configuration tests."""

from __future__ import annotations

import socket
import time

import pytest
from fastapi.testclient import TestClient

from app import main, probing
from app.cluster.simulator import FuzzLoadClusterController, _env_number

client = TestClient(main.app)


def _addrinfo(*addresses: str):
    def fake(_host: str, port: int, **_kwargs: object):
        return [(socket.AF_INET, socket.SOCK_STREAM, 6, "", (addr, port)) for addr in addresses]

    return fake


def _probe_body(url: str, count: int = 1) -> dict:
    return {"requestsPerTarget": 1, "targets": [{"id": f"t{i}", "name": "target", "url": url} for i in range(count)]}


def test_health_ok_is_never_cached(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(main, "_last_tick_at", time.monotonic())
    response = client.get("/api/health")
    assert response.status_code == 200
    assert response.headers["cache-control"] == "no-store"
    body = response.json()
    assert body["status"] == "ok"
    assert body["checks"]["control_loop"] == "ok"
    assert body["version"] == main.app.version


def test_health_reports_stalled_control_loop(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(main, "_last_tick_at", time.monotonic() - main.CONTROL_LOOP_STALE_SEC - 1)
    response = client.get("/api/health")
    assert response.status_code == 503
    assert response.json()["checks"]["control_loop"] == "stalled"


@pytest.mark.parametrize(
    ("path", "body", "expected"),
    [
        ("/api/config/algorithm", {"algorithm": "bogus"}, 400),
        ("/api/config/traffic", {"profile": "bogus"}, 400),
        ("/api/config/traffic", {"profile": "steady", "base_rps": 5}, 422),
        ("/api/chaos/inject", {"node_id": "node-99", "fault_type": "cpu_spike"}, 400),
        ("/api/chaos/inject", {"node_id": "node-1", "fault_type": "to_dict"}, 400),
        ("/api/gp/evolve", {"generations": 21}, 422),
        ("/api/proxy/probe", {"requestsPerTarget": 1, "targets": []}, 422),
        ("/api/proxy/probe", _probe_body("https://example.com", count=9), 422),
        ("/api/proxy/probe", _probe_body("http://127.0.0.1:8000"), 400),
        ("/api/proxy/probe", _probe_body("http://example.com:99999"), 400),
    ],
)
def test_invalid_input_is_rejected(path: str, body: dict, expected: int) -> None:
    assert client.post(path, json=body).status_code == expected


def test_state_survives_rejected_fault_type() -> None:
    client.post("/api/chaos/inject", json={"node_id": "node-1", "fault_type": "to_dict"})
    assert client.get("/api/state").status_code == 200


@pytest.mark.parametrize(
    "address",
    [
        "127.0.0.1",
        "10.0.0.5",
        "100.64.0.1",
        "169.254.169.254",
        "192.0.0.8",
        "198.18.0.1",
        "224.0.0.1",
        "0.0.0.0",
        "::1",
        "fd00::1",
        "fe80::1",
        "::ffff:10.0.0.1",
        "2002:7f00:1::",
        "64:ff9b::7f00:1",
    ],
)
def test_non_public_addresses_are_blocked(address: str) -> None:
    assert probing.is_disallowed_ip(address) is True


@pytest.mark.parametrize("address", ["1.1.1.1", "8.8.8.8", "2606:4700:4700::1111"])
def test_public_addresses_are_allowed(address: str) -> None:
    assert probing.is_disallowed_ip(address) is False


def test_dns_answer_containing_a_private_address_is_blocked(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(probing.socket, "getaddrinfo", _addrinfo("1.1.1.1", "10.0.0.5"))
    assert probing.resolve_probe_url("https://rebind.example") is None


def test_probe_returns_normalized_shares(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(probing.socket, "getaddrinfo", _addrinfo("1.1.1.1"))
    monkeypatch.setattr(probing, "_pinned_http_get", lambda *_args: 200)
    response = client.post("/api/proxy/probe", json=_probe_body("https://example.com", count=2))
    assert response.status_code == 200
    targets = response.json()["targets"]
    assert [t["statusCode"] for t in targets] == [200, 200]
    assert sum(t["assignedWeightPct"] for t in targets) == 100


def test_probe_connection_failure_is_reported_not_raised(monkeypatch: pytest.MonkeyPatch) -> None:
    def refuse(*_args: object) -> int:
        raise ConnectionRefusedError

    monkeypatch.setattr(probing.socket, "getaddrinfo", _addrinfo("1.1.1.1"))
    monkeypatch.setattr(probing, "_pinned_http_get", refuse)
    target = client.post("/api/proxy/probe", json=_probe_body("https://example.com")).json()["targets"][0]
    assert target["statusCode"] == 0
    assert target["errorRate"] == 1.0


@pytest.mark.parametrize("raw", ["", "  ", "abc", "nan", "inf"])
def test_env_number_falls_back_on_empty_or_invalid_values(raw: str, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("ANFIS_LEARNING_RATE", raw)
    assert _env_number("ANFIS_LEARNING_RATE", 0.015) == 0.015


def test_controller_boots_with_blank_env_example_values(monkeypatch: pytest.MonkeyPatch) -> None:
    for name in ("ANFIS_LEARNING_RATE", "ANFIS_SLA_TARGET_MS", "GP_POPULATION_SIZE", "GP_BLENDING_LAMBDA", "GO_PROXY_URL"):
        monkeypatch.setenv(name, "")
    controller = FuzzLoadClusterController()
    assert controller.go_proxy_url == "http://127.0.0.1:8080"
    assert controller.blending_lambda == 0.58


def test_modelled_benchmark_matches_published_numbers() -> None:
    results = {row["algorithm"]: row for row in main.controller.run_comparative_benchmark()}
    assert results["round_robin"]["p95_latency_ms"] == 124.13
    assert results["fuzzload"]["p95_latency_ms"] == 58.21
