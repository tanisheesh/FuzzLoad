<p align="center">
  <img src="docs/assets/logo.svg" width="64" height="64" alt="FuzzLoad logo">
</p>

<h1 align="center">FuzzLoad</h1>

<p align="center">
  <strong>Adaptive Web Server Load Balancing Using Genetic Programming and Neuro-Fuzzy Control</strong>
</p>

<p align="center">
  <a href="https://fuzzload.tanisheesh.in"><strong>Live Demo</strong></a> ·
  <a href="https://fuzzload.tanisheesh.in/api-docs">API Docs</a> ·
  <a href="docs/ARCHITECTURE.md">Architecture</a> ·
  <a href="docs/SETUP.md">Setup</a> ·
  <a href="docs/DECISIONS.md">Decisions</a>
</p>

<p align="center">
  <a href="https://github.com/tanisheesh/FuzzLoad/actions/workflows/ci.yml"><img src="https://img.shields.io/github/actions/workflow/status/tanisheesh/FuzzLoad/ci.yml?branch=main&style=flat-square&logo=githubactions&logoColor=white&label=CI" alt="CI"></a>
  <a href="https://github.com/tanisheesh/FuzzLoad/actions/workflows/codeql.yml"><img src="https://img.shields.io/github/actions/workflow/status/tanisheesh/FuzzLoad/codeql.yml?branch=main&style=flat-square&logo=github&logoColor=white&label=CodeQL" alt="CodeQL"></a>
  <img src="https://img.shields.io/badge/Go-00ADD8?style=flat-square&logo=go&logoColor=white" alt="Go">
  <img src="https://img.shields.io/badge/Python-3776AB?style=flat-square&logo=python&logoColor=white" alt="Python">
  <img src="https://img.shields.io/badge/FastAPI-009688?style=flat-square&logo=fastapi&logoColor=white" alt="FastAPI">
  <img src="https://img.shields.io/badge/Next.js-000000?style=flat-square&logo=next.js&logoColor=white" alt="Next.js">
  <img src="https://img.shields.io/badge/TypeScript-3178C6?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript">
  <img src="https://img.shields.io/badge/Docker-2496ED?style=flat-square&logo=docker&logoColor=white" alt="Docker">
  <a href="https://pkg.go.dev/github.com/tanisheesh/FuzzLoad/proxy-go/pkg/fuzzload"><img src="https://img.shields.io/badge/Go_SDK-pkg.go.dev-00ADD8?style=flat-square&logo=go&logoColor=white" alt="Go SDK"></a>
  <a href="https://doi.org/10.5281/zenodo.25884567"><img src="https://img.shields.io/badge/DOI-10.5281%2Fzenodo.25884567-007EC6?style=flat-square" alt="DOI"></a>
  <img src="https://img.shields.io/badge/License-GPL--3.0-FF5500?style=flat-square" alt="License">
  <a href="https://github.com/sponsors/tanisheesh"><img src="https://img.shields.io/badge/Sponsor-GitHub_Sponsors-EA4AAA?style=flat-square&logo=githubsponsors&logoColor=white" alt="Sponsor"></a>
  <a href="https://buymeacoffee.com/tanisheesh"><img src="https://img.shields.io/badge/Buy_Me_a_Coffee-FFDD00?style=flat-square&logo=buymeacoffee&logoColor=black" alt="Buy Me a Coffee"></a>
  <img src="https://komarev.com/ghpvc/?username=tanisheesh-FuzzLoad&style=flat-square&color=06b6d4&label=views" alt="Views">
</p>

---

## What is FuzzLoad?

Static reverse-proxy load balancers rely on fixed heuristics like Round Robin or Least Connections that keep routing traffic into CPU-spiked or I/O-stalled servers. **FuzzLoad** decouples a zero-allocation **Go Reverse Proxy & SDK** (`pkg/fuzzload`) from an out-of-band **Python Soft-Computing Control Plane**: a **5-Layer Adaptive Neuro-Fuzzy Inference System (ANFIS)** adapts routing weights every `500ms` via online momentum backpropagation, while **Genetic Programming (GP)** evolves symbolic scoring trees every `6s` over a 60-second Digital Twin replay buffer.

> **Live demo →** [https://fuzzload.tanisheesh.in](https://fuzzload.tanisheesh.in)

---

## What you get

- **Lock-Free Go Reverse Proxy & Published SDK (`proxy-go/pkg/fuzzload@v1.1.0`)** — Copy-on-Write `atomic.Pointer` routing table (`~7.5 ns/op`, `0 B/op`, `0 allocs/op`), lock-free latency ring buffer, passive circuit breaker, Prometheus `/metrics`, and standalone pure-Go adaptive mode.
- **5-Layer Neuro-Fuzzy (ANFIS) Fast Control Loop** — Maps `CPU`, `RAM`, `Latency`, and `Connections` into Gaussian + LR-Type membership sets, updates premise/consequent weights online every `500ms`, and cooperates with `ART1`/`ART2` clustering and `Exponential BAM` recall.
- **Symbolic Genetic Programming + Bitwise FLC-GA Slow Loop** — Evolves human-readable mathematical expression trees and a 12-bit structural rule mask offline against a rolling 60-second telemetry replay buffer before promoting elite weights.
- **Python SDK, CLI & Interactive Chaos Console** — Embed `from fuzzload import FuzzLoadRouter`, run `fuzzload start | probe | bench`, or test faults and real public HTTP endpoints live across `/dashboard` and `/playground`.

---

## By the numbers

| Metric | Value | Source |
|---|---|---|
| Target selection in the Go proxy | `7.5 ns/op` · `0 allocs/op` | [Go microbenchmark](bench/README.md#1-go-hot-path-github-actions--intel-xeon-platinum-8573c) in CI |
| P95 with one degraded node, adaptive mode | `88–91 ms` vs `362–364 ms` Round Robin | [Live proxy benchmark](bench/README.md#2-live-proxy-under-a-node-2-fault), simulated workers |
| Same test, Least Connections | `42–73 ms`, better than FuzzLoad | [Live proxy benchmark](bench/README.md#2-live-proxy-under-a-node-2-fault) |
| Traffic left on a node with CPU + I/O faults | `23%` → `6.7%` after 1.5 s | [Drain test](bench/README.md#how-fast-a-faulty-node-is-drained) |
| Automated tests | `15` Go · `50` Python · `5` frontend unit · `15` Playwright (desktop + mobile) | `proxy-go/`, `backend/tests/`, `frontend/tests/` |

---

## Stack

| Layer | Tech |
|---|---|
| Frontend | Next.js (App Router) · React · TypeScript · Tailwind CSS · Recharts |
| Data Plane & Go SDK | Go (`net/http/httputil` · `atomic.Pointer` · `LatencyRing`) |
| AI Control Plane & Python SDK | Python · FastAPI · Pydantic · Pure-Python 5-Layer ANFIS, Symbolic GP & ART/BAM · `fuzzload` CLI |
| Cluster & Telemetry | Heterogeneous Go Workers · Sliding-Window P50/P95/P99 · Prometheus `/metrics` · Chaos Injector |
| Infra & Security | Vercel (`bom1`, security headers) · Multi-Stage Docker / Render · CodeQL · Gitleaks · Renovate (`Yantra [bot]`) |

---

## Engineering Decisions

**Why decouple the Go Data Plane from the Python AI Control Plane?**
Running neural backpropagation or symbolic tree evaluation synchronously inside an HTTP handler adds milliseconds of jitter per request. Keeping request forwarding on a lock-free Go `atomic.Pointer` table achieves `~7.5 ns/op` (`0 allocs/op`), while Python updates weights asynchronously every `500ms` (or pure Go adapts standalone via `StartAutoControlLoop`).

**Why combine Neuro-Fuzzy (ANFIS) and Genetic Programming instead of Deep RL?**
Deep Reinforcement Learning (PPO/DQN) behaves as an opaque black box and can explore catastrophically during unseen traffic spikes. Gaussian fuzzy rules provide zero-epoch cold-start safety, 5-layer ANFIS adapts smoothly via gradient descent, and Genetic Programming evolves explicit mathematical formulas engineers can audit directly.

**Why evaluate Genetic Programming trees on a 60s Digital Twin Replay Buffer instead of live traffic?**
Mutated candidate trees can produce unstable scores before selection. Evaluating 36 candidate trees offline against the rolling 60-second replay buffer keeps bad candidates away from real requests, and only the best formula is promoted into live routing.

**What would you improve next?**
Move L4 packet forwarding into a Linux eBPF/XDP kernel-bypass program reading weights from pinned BPF maps once single-host traffic exceeds `100K RPS`, upgrade Type-1 Gaussian sets to Interval Type-2 Fuzzy Logic for high-variance multi-AZ jitter, and switch the 500ms HTTP control sync to streaming gRPC protobufs.

---

## Docs

| Document | Description |
|---|---|
| [PRD](docs/PRD.md) | Product requirements — quantified impact, acceptance criteria, edge cases, unit economics |
| [Architecture](docs/ARCHITECTURE.md) | System topology (Mermaid), API contracts, ring-buffer schema, soft-computing pipeline, scale ceilings |
| [Decisions](docs/DECISIONS.md) | Technical ADRs — comparison matrices, tradeoffs, and reversal triggers |
| [Usage](docs/USAGE.md) | Go SDK (`pkg/fuzzload`), Python SDK (`fuzzload`), CLI commands, and HTTP/WS API reference |
| [Setup](docs/SETUP.md) | Local dev onboarding, env var matrix, verification suite, and troubleshooting |
| [Deploy](docs/DEPLOY.md) | Production topology, security headers, smoke checks, rollback, and incident runbooks |
| [Benchmarks](bench/README.md) | Method, measured and modelled results for all five policies, and how to reproduce them |
| [Contributing](CONTRIBUTING.md) | Branching, PR gates, emoji commit style, and AI contribution rules |
| [Changelog](CHANGELOG.md) | Release history mapped to commit history |
| [Security](SECURITY.md) | Vulnerability reporting, automated controls, and Safe Harbor |
| [Accessibility](ACCESSIBILITY.md) | WCAG AA commitment, testing coverage, and barrier reporting |

---

## Citation

If you use FuzzLoad in your research, please cite it (metadata in [CITATION.cff](CITATION.cff)):

```bibtex
@software{tanisheesh_FuzzLoad,
  author    = "Poddar, Tanish",
  title     = "FuzzLoad",
  year      = "2027",
  publisher = "Zenodo",
  doi       = "10.5281/zenodo.25884567",
  url       = "https://doi.org/10.5281/zenodo.25884567"
}
```

---

<div align="center">

<h3>Tanish Poddar</h3>

<a href="https://tanisheesh.in"><img src="https://img.shields.io/badge/Website-tanisheesh.in-111111?style=flat-square&logo=googlechrome&logoColor=white" alt="Website"></a>
<a href="https://linkedin.com/in/tanisheesh"><img src="https://img.shields.io/badge/LinkedIn-tanisheesh-0A66C2?style=flat-square" alt="LinkedIn"></a>
<a href="https://github.com/tanisheesh"><img src="https://img.shields.io/badge/GitHub-tanisheesh-181717?style=flat-square&logo=github&logoColor=white" alt="GitHub"></a>
<a href="mailto:hi@tanisheesh.in"><img src="https://img.shields.io/badge/Email-hi%40tanisheesh.in-EA4335?style=flat-square&logo=gmail&logoColor=white" alt="Email"></a>

</div>
