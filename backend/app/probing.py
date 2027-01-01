"""SSRF-hardened HTTP probing of public upstream targets."""

from __future__ import annotations

import http.client
import ipaddress
import math
import socket
import ssl
import time
import urllib.parse
from typing import TYPE_CHECKING

from pydantic import BaseModel, Field

if TYPE_CHECKING:
    from app.cluster.simulator import FuzzLoadClusterController

MAX_PROBE_TARGETS = 8
PROBE_TIMEOUT_SEC = 5.0
FAILED_PROBE_MIN_MS = 800.0

_NAT64_PREFIXES = (ipaddress.ip_network("64:ff9b::/96"), ipaddress.ip_network("64:ff9b:1::/48"))


class UnsafeProbeUrlError(ValueError):
    """Raised when a probe URL is malformed or could reach a non-public address."""


class ProbeTargetItem(BaseModel):
    id: str = Field(max_length=64)
    name: str = Field(max_length=120)
    url: str = Field(max_length=2048)
    cores: float = Field(default=2.0, ge=0.5, le=64.0)


class ProxyProbeRequest(BaseModel):
    requestsPerTarget: int = Field(default=3, ge=1, le=10)
    targets: list[ProbeTargetItem] = Field(min_length=1, max_length=MAX_PROBE_TARGETS)


class ProbeResultItem(BaseModel):
    id: str
    name: str
    url: str
    cores: float
    statusCode: int
    p50LatencyMs: float
    p95LatencyMs: float
    errorRate: float
    anfisScore: float
    gpScore: float
    rawWeight: float
    assignedWeightPct: int


class ProxyProbeResponse(BaseModel):
    status: str
    targets: list[ProbeResultItem]


def is_disallowed_ip(ip_str: str) -> bool:
    """Return True unless the literal IP address is globally routable unicast."""
    try:
        ip = ipaddress.ip_address(ip_str.strip("[]"))
    except ValueError:
        return True
    if isinstance(ip, ipaddress.IPv6Address):
        # Transition addresses embed an IPv4 destination, so judge that one.
        embedded = ip.ipv4_mapped or ip.sixtofour
        if embedded is not None:
            ip = embedded
        elif ip.teredo is not None or any(ip in net for net in _NAT64_PREFIXES):
            return True
    return not ip.is_global or ip.is_multicast


def parse_probe_url(raw_url: str) -> tuple[urllib.parse.ParseResult, str, int] | None:
    """Validate scheme, credentials, port and host without touching DNS. Returns (url, host, port)."""
    try:
        parsed = urllib.parse.urlparse(raw_url)
        explicit_port = parsed.port
    except ValueError:
        return None
    if parsed.scheme not in ("http", "https") or not parsed.hostname:
        return None
    if parsed.username or parsed.password:
        return None
    host = parsed.hostname.lower().rstrip(".")
    if host in ("localhost", "metadata.google.internal") or host.endswith((".local", ".internal", ".localhost")):
        return None
    try:
        ipaddress.ip_address(host)
    except ValueError:
        pass
    else:
        if is_disallowed_ip(host):
            return None
    default_port = 443 if parsed.scheme == "https" else 80
    return parsed, host, default_port if explicit_port is None else explicit_port


def resolve_probe_url(raw_url: str) -> tuple[urllib.parse.ParseResult, str, int] | None:
    """Validate the URL, resolve DNS, reject any non-public answer, and return a pinned IP."""
    checked = parse_probe_url(raw_url)
    if checked is None:
        return None
    parsed, host, port = checked
    try:
        infos = socket.getaddrinfo(host, port, type=socket.SOCK_STREAM)
    except (OSError, UnicodeError):
        return None
    addresses = [str(info[4][0]) for info in infos]
    if not addresses or any(is_disallowed_ip(addr) for addr in addresses):
        return None
    return parsed, addresses[0], port


def _pinned_http_get(parsed: urllib.parse.ParseResult, pinned_ip: str, port: int) -> int:
    """GET over HTTP/HTTPS directly to the DNS-pinned IP without following redirects."""
    hostname = parsed.hostname or pinned_ip
    host_label = f"[{hostname}]" if ":" in hostname else hostname
    path = parsed.path or "/"
    if parsed.query:
        path = f"{path}?{parsed.query}"

    conn = http.client.HTTPConnection(pinned_ip, port=port, timeout=PROBE_TIMEOUT_SEC)
    try:
        conn.connect()
        if parsed.scheme == "https":
            ctx = ssl.create_default_context()
            ctx.minimum_version = ssl.TLSVersion.TLSv1_2
            conn.sock = ctx.wrap_socket(conn.sock, server_hostname=hostname)
        conn.request(
            "GET",
            path,
            headers={
                "Host": host_label if parsed.port is None else f"{host_label}:{port}",
                "User-Agent": "FuzzLoad-Control-Plane/1.1",
                "Connection": "close",
            },
        )
        resp = conn.getresponse()
        resp.read(4096)
        if 300 <= resp.status < 400:
            raise ValueError(f"Redirects are disabled during probing (HTTP {resp.status})")
        return int(resp.status)
    finally:
        conn.close()


def run_probe(req: ProxyProbeRequest, controller: FuzzLoadClusterController) -> ProxyProbeResponse:
    """Probe every target and convert measured latency into ANFIS + GP routing shares."""
    resolved = []
    for target in req.targets:
        destination = resolve_probe_url(target.url)
        if destination is None:
            raise UnsafeProbeUrlError(f"Blocked unsafe or private probe URL: {target.url}")
        resolved.append((target, destination))

    results: list[ProbeResultItem] = []
    for target, (parsed, pinned_ip, port) in resolved:
        samples: list[float] = []
        status_code = 0
        errors = 0
        for _ in range(req.requestsPerTarget):
            started = time.perf_counter()
            try:
                status_code = _pinned_http_get(parsed, pinned_ip, port)
                failed = status_code >= 400
                samples.append((time.perf_counter() - started) * 1000.0)
            except (OSError, http.client.HTTPException, ValueError):
                failed = True
                samples.append(max((time.perf_counter() - started) * 1000.0, FAILED_PROBE_MIN_MS))
            errors += failed

        samples.sort()
        p95 = samples[-1]
        err_rate = errors / req.requestsPerTarget
        norm_lat = min(1.0, p95 / 600.0)
        est_cpu = min(0.95, 0.15 + norm_lat * 0.65 + err_rate * 0.5)
        anfis_score, gp_score = controller.score_probe(est_cpu, norm_lat, err_rate, target.cores)
        raw_weight = ((0.58 * anfis_score + 0.42 * gp_score) ** 1.85) * math.sqrt(max(1.0, target.cores) / 2.0)
        results.append(
            ProbeResultItem(
                id=target.id,
                name=target.name,
                url=target.url,
                cores=target.cores,
                statusCode=status_code,
                p50LatencyMs=round(samples[len(samples) // 2], 1),
                p95LatencyMs=round(p95, 1),
                errorRate=round(err_rate, 3),
                anfisScore=round(anfis_score, 1),
                gpScore=round(gp_score, 1),
                rawWeight=0.01 if errors == req.requestsPerTarget else raw_weight,
                assignedWeightPct=0,
            )
        )

    total = sum(item.rawWeight for item in results) or 1.0
    for item in results:
        item.assignedWeightPct = max(1, round(item.rawWeight / total * 100))
    return ProxyProbeResponse(status="ok", targets=results)
