# FuzzLoad — Benchmark Methodology & Results

Three separate benchmarks, each answering a different question. Only the second one sends real HTTP traffic.

| Benchmark | What it is | Command |
|---|---|---|
| Hot path | Go microbenchmark of target selection | `go test -run=^$ -bench=. -benchmem ./pkg/fuzzload` (in `proxy-go/`) |
| Live proxy | Real HTTP requests through the Go proxy to its built-in simulated workers | `python bench/run_benchmark.py --live-go` |
| Model | Deterministic queueing model, no traffic | `python bench/run_benchmark.py` |

## 1. Go hot path (GitHub Actions — Intel Xeon Platinum 8573C)

```text
BenchmarkSelectUpstreamFuzzLoad-4   160513838   7.489 ns/op   0 B/op   0 allocs/op
BenchmarkLatencyRingRecord-4         26850603   45.07 ns/op   0 B/op   0 allocs/op
```

`SelectUpstream` reads an `atomic.Pointer` snapshot with no locks and no heap allocations. Percentiles are sorted only when `/api/telemetry` or `/metrics` is read.

## 2. Live proxy under a Node-2 fault

Each policy gets 2,000 requests at a concurrency of 24, while Node-2 has a CPU spike and I/O lag (about +215 ms per request). The script injects the fault and clears it afterwards. In **fixed** mode the `anfis_only` and `fuzzload` policies keep one hand-picked weight vector; in **adaptive** mode (`--standalone-auto`) the Go control loop sets their weights every 500 ms.

| Policy | P95 fixed (ms) | P95 adaptive (ms) | Requests/s fixed | Requests/s adaptive |
|---|---:|---:|---:|---:|
| Round Robin | 363–364 | 362–364 | 229–233 | 211–230 |
| Weighted Round Robin | 364–365 | 364–365 | 257–259 | 258–259 |
| ANFIS only | 307 | 238–242 | 448–472 | 602–627 |
| **FuzzLoad** | 251–252 | **88–91** | 479–546 | **638–639** |
| **Least Connections** | **42–43** | **42–73** | 698–727 | 581–731 |

Measured 2027-01-02, two runs per mode, client and proxy in one Docker network on a laptop (AMD Ryzen 5 5625U). All requests succeeded.

**How to read it**

- Adaptive FuzzLoad cuts P95 by about 75% against Round Robin.
- Least Connections does better still on P95 here. Every worker is reached through one proxy and the fault shows up directly as open connections, which is the ideal case for that policy. FuzzLoad also keeps sending the slow node a few percent of traffic.
- Workers are simulated: they sleep for a modelled delay instead of doing CPU work. Expect different numbers with real services.

Reproduce it from the repository root:

```bash
docker compose build
docker run -d --rm --name fuzzload-bench -e FUZZLOAD_ADMIN_TOKEN=bench fuzzload-proxy-go \
  --port 8080 --spawn-workers=true --loadgen-rps=0 --standalone-auto   # omit the last flag for fixed mode
docker run --rm --network container:fuzzload-bench -e FUZZLOAD_ADMIN_TOKEN=bench \
  -v "$PWD:/src:ro" -w /src fuzzload-ai-control-plane \
  python bench/run_benchmark.py --live-go --requests 2000 --concurrency 24
docker stop fuzzload-bench
```

Run the client inside the Docker network as shown. Going through Docker Desktop's port forwarding on Windows made results vary widely.

### How fast a faulty node is drained

Share of traffic sent to Node-2 after a fault, with the Python control plane driving the proxy (`docker compose up`, one run):

| Fault on Node-2 | Before | 0.5 s | 1 s | 1.5 s | 3 s | 5 s |
|---|---:|---:|---:|---:|---:|---:|
| CPU spike | 23.3% | 23.3% | 15.6% | 11.9% | 9.2% | 8.1% |
| CPU spike + I/O lag | 23.0% | 19.0% | 11.0% | 6.7% | 3.2% | 2.9% |
| Offline | 4.3% | 0% | 0% | 0% | 0% | 0% |

## 3. Queueing model (480 RPS, Node-2 degraded)

The same numbers on every run. Each policy is scored with one fixed, hand-picked weight vector, so this compares traffic splits, not the learning itself. The website shows this table.

| Policy | P50 (ms) | P95 (ms) | P99 (ms) | Throughput (RPS) | Error rate | Jain's fairness |
|---|---:|---:|---:|---:|---:|---:|
| Round Robin | 62.71 | 124.13 | 169.13 | 442.7 | 7.78% | 0.8005 |
| Least Connections | 48.25 | 93.30 | 129.35 | 457.8 | 4.62% | 0.9102 |
| Weighted Round Robin | 43.12 | 82.70 | 115.69 | 467.4 | 2.62% | 0.9393 |
| ANFIS only | 33.81 | 64.40 | 92.08 | 468.7 | 2.35% | 0.9551 |
| **FuzzLoad** | **30.40** | **58.21** | **84.09** | 467.7 | 2.57% | 0.8608 |

FuzzLoad has the lowest latency and a lower fairness index, because it moves traffic away from the slow node on purpose.

---

<div align="center">

<h3>Tanish Poddar</h3>

<a href="https://tanisheesh.in"><img src="https://img.shields.io/badge/Website-tanisheesh.in-111111?style=flat-square&logo=googlechrome&logoColor=white" alt="Website"></a>
<a href="https://linkedin.com/in/tanisheesh"><img src="https://img.shields.io/badge/LinkedIn-tanisheesh-0A66C2?style=flat-square" alt="LinkedIn"></a>
<a href="https://github.com/tanisheesh"><img src="https://img.shields.io/badge/GitHub-tanisheesh-181717?style=flat-square&logo=github&logoColor=white" alt="GitHub"></a>
<a href="mailto:hi@tanisheesh.in"><img src="https://img.shields.io/badge/Email-hi%40tanisheesh.in-EA4335?style=flat-square&logo=gmail&logoColor=white" alt="Email"></a>

</div>
