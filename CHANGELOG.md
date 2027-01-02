# Changelog

All notable changes to **FuzzLoad** are documented here.

---

## [Unreleased]

---

## [1.1] — 2027-01-02

### ✨ Added
- Web app: `/api/health`, interactive `/api-docs` with `/api/openapi.json`, `/privacy`, `/terms`, `/llms.txt`, `/indexnow-key.txt`, a real 404 page, and an error page
- Footer with live service status, legal links, and sponsor links
- The live benchmark injects its own fault on Node-2, so its results can be reproduced
- The production dashboard runs against a live Go + Python cluster on Render, and falls back to the in-browser simulation while it sleeps
- `CITATION.cff` and `.zenodo.json`
- Go SDK published as `proxy-go/v1.1.0` (Go module tags need a third number)

### 🎊 Improved
- Dashboard styles moved to Tailwind CSS v4
- Pages are rendered on the server with their own titles, descriptions, and canonical URLs, and fonts are self-hosted
- Benchmark figures on the site and in the docs now match what `bench/run_benchmark.py` produces. The earlier `-69.5%` P95 and `0.974` fairness figures could not be reproduced and were removed
- The prober shows no values until a target has been measured, and reports request errors
- Docker build context for the dashboard shrank from about 500 MB to under 1 MB, and no longer includes local `.env` files

### 🔒 Security
- Updated `es-toolkit` (template injection) and `postcss-selector-parser` (CPU exhaustion) to patched versions
- `POST /api/loadgen` on the Go proxy now requires the admin token or a loopback caller, and loopback access refuses browser requests from other origins
- Hardened SSRF protections on `/api/probe` (Next.js) and `/api/proxy/probe` (FastAPI) with DNS resolution, pinned outbound IP sockets, IPv4-mapped IPv6 (`::ffff:7f00:1`) filtering, TLS 1.2+ enforcement, and HTTP 3xx redirect blocking
- Protected mutating Go proxy admin endpoints (`POST /api/weights`, `POST /api/chaos`) with constant-time `Bearer FUZZLOAD_ADMIN_TOKEN` / loopback authorization and added `Proxy.AdminHandler()`
- Added `frontend/vercel.json` production security headers (`HSTS`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`)
- Restricted FastAPI CORS origins via `CORS_ORIGINS` environment variable

### 🐛 Fixed
- The HTTP prober reported every hostname as offline, because of a DNS lookup callback mismatch
- Clients that disconnect early no longer trip the circuit breaker of a healthy upstream
- Unknown routing policies are rejected instead of silently running as `fuzzload`
- The Python control loop no longer blocks API requests while it runs, and blank environment variables no longer crash startup
- The dashboard Docker image builds again on Node 26, and weight updates are authorized between Compose containers
- The demo load generator stays off in the unified image when you configure your own upstreams
- Fixed Go proxy transport-error double counting, added `statusCaptureWriter.Unwrap()` for WebSocket/SSE upgrades, returned `503 Service Unavailable` when all nodes are unavailable, added passive circuit-breaker cooldown recovery + half-open failure re-tripping, worker `ReadHeaderTimeout`, and graceful `Shutdown` waiting
- Fixed non-4-node custom cluster BAM sizing, configured `FUZZLOAD_WEIGHTS` mapping to `static_weight`, and credential stripping in node display labels
- Resolved all CodeQL static-analysis findings across Go, Python, and TypeScript

### 🧪 Tests & Automation
- Added Playwright E2E + `@axe-core/playwright` WCAG AA accessibility + mobile/desktop overflow smoke suite across `/`, `/dashboard`, `/playground`, and `/how-it-works`
- Added runtime `AGENTS.md`, `docs/USAGE.md`, `.coderabbit.yaml`, `.github/CODEOWNERS`, `.github/labeler.yml`, CodeQL, Gitleaks CLI full-range secret scanning, Dependency Review, tag Releases, and Renovate (`Yantra [bot]`)

---

## [1.0.1] — 2026-11-21

### ✨ Added
- Published `proxy-go/v1.0.1` on `pkg.go.dev` with circuit-breaker recovery, admin route auth, `ResponseController` `Unwrap()`, empty-pool `503`, and graceful shutdown

---

## [1.0.0] — 2026-11-21

### ✨ Added
- Published zero-allocation lock-free Go SDK (`github.com/tanisheesh/FuzzLoad/proxy-go/pkg/fuzzload`) with Copy-on-Write (`atomic.Pointer`) routing table (`4.8–7.5 ns/op`, `0 B/op`, `0 allocs/op`), atomic latency ring buffer, passive circuit breaker, active `/healthz` prober, Prometheus `/metrics`, and standalone pure-Go Neuro-Fuzzy + GP auto-adaptation loop
- Configurable Go reverse proxy CLI (`fuzzload-proxy`) supporting `--port`, `--upstreams`, `--weights`, `--policy`, `--config`, `--spawn-workers`, `--standalone-auto`, and `--loadgen-rps`
- Bidirectional Go Data Plane <-> Python AI Control Plane telemetry, weight, and chaos synchronization
- Public Python SDK (`from fuzzload import FuzzLoadRouter`) and multi-command CLI (`fuzzload start`, `fuzzload probe`, `fuzzload bench`)
- 5-Layer Takagi-Sugeno ANFIS with online momentum backpropagation, Symbolic Genetic Programming + Bitwise FLC-GA co-optimizer, and ART1/ART2 + Exponential BAM associative memory
- Next.js 16 observability dashboard (`/`, `/dashboard`, `/playground`, `/how-it-works`) with live topology, Gaussian membership curves, GP syntax tree inspector, chaos injection, real HTTP endpoint prober, and CSV/JSON/LaTeX exporters

---

[Unreleased]: https://github.com/tanisheesh/FuzzLoad/compare/v1.1...HEAD
[1.1]: https://github.com/tanisheesh/FuzzLoad/releases/tag/v1.1
[1.0.1]: https://github.com/tanisheesh/FuzzLoad/releases/tag/proxy-go/v1.0.1
[1.0.0]: https://github.com/tanisheesh/FuzzLoad/releases/tag/v1.0.0

---

<div align="center">

<h3>Tanish Poddar</h3>

<a href="https://tanisheesh.in"><img src="https://img.shields.io/badge/Website-tanisheesh.in-111111?style=flat-square&logo=googlechrome&logoColor=white" alt="Website"></a>
<a href="https://linkedin.com/in/tanisheesh"><img src="https://img.shields.io/badge/LinkedIn-tanisheesh-0A66C2?style=flat-square" alt="LinkedIn"></a>
<a href="https://github.com/tanisheesh"><img src="https://img.shields.io/badge/GitHub-tanisheesh-181717?style=flat-square&logo=github&logoColor=white" alt="GitHub"></a>
<a href="mailto:hi@tanisheesh.in"><img src="https://img.shields.io/badge/Email-hi%40tanisheesh.in-EA4335?style=flat-square&logo=gmail&logoColor=white" alt="Email"></a>

</div>
