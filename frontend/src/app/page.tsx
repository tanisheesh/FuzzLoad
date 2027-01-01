import Link from "next/link";
import { Navbar } from "@/components/navbar";
import { QuickstartTabs } from "@/components/quickstart-tabs";
import { SiteFooter } from "@/components/site-footer";
import { MODELLED_BENCHMARK } from "@/lib/benchmark-results";
import { pageMetadata, SITE_URL } from "@/lib/site";

export const metadata = {
  ...pageMetadata(
    "/",
    "FuzzLoad: Adaptive Load Balancing with ANFIS and GP",
    "Adaptive Layer 7 load balancer: a lock-free Go reverse proxy whose routing weights are tuned every 500ms by a neuro-fuzzy network and genetic programming.",
  ),
  title: { absolute: "FuzzLoad: Adaptive Load Balancing with ANFIS and GP" },
};

const jsonLd = {
  "@context": "https://schema.org",
  "@type": "SoftwareApplication",
  name: "FuzzLoad",
  operatingSystem: "Linux, Windows, macOS, Docker",
  applicationCategory: "DeveloperApplication",
  url: SITE_URL,
  author: {
    "@type": "Person",
    name: "Tanish Poddar",
    url: "https://tanisheesh.in",
  },
  description:
    "Adaptive Web Server Load Balancing Using Genetic Programming and 5-Layer Takagi-Sugeno Neuro-Fuzzy Control.",
  offers: {
    "@type": "Offer",
    price: "0",
    priceCurrency: "USD",
  },
};

export default function LandingPage() {
  return (
    <div className="min-h-screen flex flex-col overflow-x-hidden">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <Navbar />

      <main className="flex-1 max-w-[1400px] w-full mx-auto px-3 sm:px-6 lg:px-8">
        {/* HERO GRID */}
        <section className="grid grid-cols-1 lg:grid-cols-12 border-x border-b border-[#222220]">
          {/* Left 7 Cols */}
          <div className="lg:col-span-7 p-5 sm:p-8 lg:p-12 border-b lg:border-b-0 lg:border-r border-[#222220] flex flex-col justify-between min-w-0">
            <div>
              <div className="inline-flex items-center gap-2 font-mono text-[10px] sm:text-[11px] uppercase tracking-[0.14em] sm:tracking-[0.18em] text-[#ff5500] mb-4 sm:mb-6">
                <span className="w-2 h-2 shrink-0 bg-[#ff5500] inline-block" />
                <span>L7 REVERSE PROXY // 5-LAYER ANFIS // SYMBOLIC GP</span>
              </div>

              <h1 className="font-display font-black uppercase text-[clamp(42px,10vw,100px)] leading-[0.9] tracking-tight text-[#f2efe9] mb-5 sm:mb-6 break-words">
                STATIC ROUTING
                <br />
                BREAKS UNDER
                <br />
                <span className="text-[#ff5500]">TAIL LATENCY.</span>
              </h1>

              <p className="text-sm sm:text-base lg:text-lg text-[#88857e] max-w-xl leading-relaxed mb-6 sm:mb-8">
                Round Robin and Least Connections route blindly into CPU spikes and I/O stalls.{" "}
                <strong className="text-[#f2efe9] font-semibold">FuzzLoad</strong> decouples a lock-free{" "}
                <strong className="text-[#f2efe9] font-semibold">Go Reverse Proxy</strong> from a dual-loop AI control plane: a{" "}
                <strong className="text-[#f2efe9] font-semibold">5-Layer Takagi-Sugeno Neuro-Fuzzy network</strong> updating weights every 500ms via online gradient descent, paired with{" "}
                <strong className="text-[#f2efe9] font-semibold">Genetic Programming</strong> evolving symbolic heuristics over a 60s traffic replay buffer.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-3 pt-2">
              <Link href="/dashboard" className="brutal-btn brutal-btn-primary w-full sm:w-auto">
                LAUNCH LIVE CLUSTER CONSOLE →
              </Link>
              <Link href="/playground" className="brutal-btn w-full sm:w-auto">
                BENCHMARK ANY URL →
              </Link>
              <a
                href="https://pkg.go.dev/github.com/tanisheesh/FuzzLoad/proxy-go/pkg/fuzzload"
                target="_blank"
                rel="noopener noreferrer"
                className="brutal-btn w-full sm:w-auto"
              >
                GO SDK DOCS ↗
              </a>
              <Link href="/how-it-works" className="brutal-btn w-full sm:w-auto">
                READ MATH SPEC
              </Link>
            </div>
          </div>

          {/* Right 5 Cols: Raw Hardware-Style Telemetry Readout */}
          <div className="lg:col-span-5 bg-[#0b0b0b] flex flex-col justify-between min-w-0">
            <div className="panel-header">
              <span>CONTROL_PLANE // ILLUSTRATIVE STATE</span>
              <span className="text-[#00e676]">● LOOP: 500ms</span>
            </div>

            <div className="p-4 sm:p-6 space-y-4 sm:space-y-5 font-mono text-xs">
              <div className="space-y-2.5 sm:space-y-3">
                {[
                  { id: "NODE_01", spec: "4vCPU · 16GB", share: 51, p95: "19.8ms", state: "OPTIMAL", bar: "bg-[#00e676]" },
                  { id: "NODE_02", spec: "2vCPU · I/O FAULT", share: 7, p95: "142.0ms", state: "DRAINED", bar: "bg-[#ff2a2a]" },
                  { id: "NODE_03", spec: "2vCPU · 16GB", share: 35, p95: "24.1ms", state: "OPTIMAL", bar: "bg-[#00e676]" },
                  { id: "NODE_04", spec: "1vCPU · 4GB", share: 7, p95: "38.5ms", state: "CAPPED", bar: "bg-[#ffb300]" },
                ].map((n) => (
                  <div key={n.id} className="border border-[#222220] bg-[#111111] p-2.5 sm:p-3">
                    <div className="flex flex-wrap items-center justify-between gap-1 mb-1.5">
                      <div className="truncate">
                        <span className="text-[#f2efe9] font-bold">{n.id}</span>
                        <span className="text-[#88857e] ml-1.5 text-[11px]">[{n.spec}]</span>
                      </div>
                      <span
                        className={`text-[10px] px-1.5 py-0.5 border shrink-0 ${
                          n.state === "DRAINED"
                            ? "border-[#ff2a2a] text-[#ff2a2a]"
                            : n.state === "CAPPED"
                            ? "border-[#ffb300] text-[#ffb300]"
                            : "border-[#00e676] text-[#00e676]"
                        }`}
                      >
                        {n.state}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-[#88857e] mb-1.5">
                      <span>P95: {n.p95}</span>
                      <span className="text-[#f2efe9] font-bold">WEIGHT: {n.share}%</span>
                    </div>
                    <div className="w-full h-2 bg-[#1c1c1a]">
                      <div className={`h-full ${n.bar}`} style={{ width: `${n.share}%` }} />
                    </div>
                  </div>
                ))}
              </div>

              <div className="border border-[#222220] bg-[#080808] p-3 sm:p-3.5 space-y-1">
                <div className="text-[10px] text-[#ff5500] uppercase tracking-wider">
                  EXAMPLE EVOLVED GP EXPRESSION
                </div>
                <div tabIndex={0} className="text-[#00e676] text-[11px] sm:text-xs overflow-x-auto custom-scrollbar whitespace-nowrap pb-1">
                  Φ(x) = (1.00 - CPU²) / (0.25 + LAT × (1.00 + CONN))
                </div>
              </div>
            </div>

            <div className="border-t border-[#222220] px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-2 font-mono text-[10px] sm:text-[11px] text-[#88857e]">
              <span>NODE_02 UNDER I/O FAULT</span>
              <Link href="/dashboard" className="text-[#ff5500] hover:underline font-bold">
                INJECT CHAOS FAULT →
              </Link>
            </div>
          </div>
        </section>

        {/* METRICS STRIP */}
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 border-x border-b border-[#222220] bg-[#0b0b0b]">
          {[
            { num: "~7.5 ns", label: "GO ATOMIC PROXY LOOKUP", sub: "0 B/op · 0 allocs/op (Go microbenchmark)" },
            { num: "-53%", label: "MODELLED P95 LATENCY", sub: "58.2ms vs 124.1ms Round Robin" },
            { num: "500ms", label: "ANFIS + PURE-GO ADAPTATION", sub: "Online backprop + standalone Go SDK" },
            { num: "5", label: "ROUTING POLICIES", sub: "Hot-swapped atomically, no restart" },
          ].map((m, idx) => (
            <div
              key={m.label}
              className={`p-5 sm:p-7 border-b lg:border-b-0 border-[#222220] ${
                idx % 2 === 0 ? "sm:border-r" : ""
              } ${idx < 3 ? "lg:border-r" : "last:border-b-0"}`}
            >
              <div className="font-display font-black text-4xl sm:text-5xl text-[#ff5500] tracking-tight">
                {m.num}
              </div>
              <div className="font-mono font-bold text-xs text-[#f2efe9] mt-2 tracking-wider">
                {m.label}
              </div>
              <div className="font-mono text-[11px] text-[#88857e] mt-1">{m.sub}</div>
            </div>
          ))}
        </section>

        {/* 3-PILLAR ARCHITECTURE */}
        <section className="border-x border-b border-[#222220]">
          <div className="p-5 sm:p-8 lg:p-10 border-b border-[#222220]">
            <div className="font-mono text-[11px] sm:text-xs text-[#ff5500] uppercase tracking-widest mb-2">
              // ARCHITECTURAL SPECIFICATION
            </div>
            <h2 className="font-display font-black text-3xl sm:text-4xl lg:text-5xl uppercase tracking-tight text-[#f2efe9]">
              THREE SOFT-COMPUTING LOOPS. ONE LOCK-FREE PROXY.
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-[#222220]">
            {[
              {
                idx: "01",
                tag: "UNCERTAINTY LAYER",
                title: "TAKAGI-SUGENO FUZZY LOGIC",
                eq: "μ(x) = exp(-(x - c)² / 2σ²)",
                body: "Static rules like 'if CPU > 80% drop server' cause violent routing oscillation. FuzzLoad maps CPU, RAM, Latency, and Active Connections into smooth Gaussian membership degrees (Low, Medium, High) across 12 firing rules.",
              },
              {
                idx: "02",
                tag: "FAST LOOP // 500ms",
                title: "5-LAYER DIFFERENTIABLE ANFIS",
                eq: "w_{t+1} = w_t - η · ∂L_SLA / ∂w",
                body: "Wraps the fuzzy inference system inside a 5-layer neural network. Every 500ms, analytical backpropagation adjusts membership centers (c), widths (σ), and linear rule weights to penalize SLA violations.",
              },
              {
                idx: "03",
                tag: "SLOW LOOP // 6s REPLAY",
                title: "SYMBOLIC GENETIC PROGRAMMING",
                eq: "P_i ∝ λ·S_ANFIS + (1-λ)·Φ_GP(x)",
                body: "Evolves a population of 36 mathematical syntax trees via tournament selection, subtree crossover, and mutation against a 60-second Digital Twin replay buffer — discovering non-linear I/O bottlenecks safely offline.",
              },
            ].map((card) => (
              <div key={card.idx} className="p-5 sm:p-7 lg:p-8 flex flex-col justify-between min-w-0">
                <div>
                  <div className="flex items-center justify-between font-mono text-xs mb-4 sm:mb-6">
                    <span className="text-[#ff5500] font-bold">
                      [{card.idx}] {card.tag}
                    </span>
                  </div>
                  <h3 className="font-display font-black text-2xl sm:text-3xl text-[#f2efe9] tracking-tight mb-3">
                    {card.title}
                  </h3>
                  <p className="text-xs sm:text-sm text-[#88857e] leading-relaxed mb-6">{card.body}</p>
                </div>
                <div tabIndex={0} className="border border-[#222220] bg-[#0b0b0b] p-3 font-mono text-[11px] sm:text-xs text-[#00e676] overflow-x-auto">
                  {card.eq}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* DEVELOPER INTEGRATION & BENCHMARK */}
        <section className="grid grid-cols-1 lg:grid-cols-12 border-x border-b border-[#222220]">
          {/* Left 6 Cols: Quickstart Code */}
          <div className="lg:col-span-6 p-5 sm:p-8 lg:p-10 border-b lg:border-b-0 lg:border-r border-[#222220] flex flex-col justify-between min-w-0">
            <div>
              <div className="font-mono text-[11px] sm:text-xs text-[#ff5500] uppercase tracking-widest mb-2">
                // DROP-IN INTEGRATION
              </div>
              <h2 className="font-display font-black text-3xl sm:text-4xl uppercase text-[#f2efe9] mb-4">
                DEPLOY IN FRONT OF ANY CLUSTER
              </h2>

              <QuickstartTabs />
            </div>

            <div className="mt-6 pt-4 border-t border-[#222220] flex flex-wrap items-center justify-between gap-2 font-mono text-xs">
              <span className="text-[#88857e]">Want to benchmark a live endpoint right now?</span>
              <Link href="/playground" className="text-[#00e676] font-bold hover:underline">
                OPEN HTTP PROBER →
              </Link>
            </div>
          </div>

          {/* Right 6 Cols: Modelled Benchmark Table */}
          <div className="lg:col-span-6 p-5 sm:p-8 lg:p-10 flex flex-col justify-between min-w-0">
            <div>
              <div className="font-mono text-[11px] sm:text-xs text-[#ff5500] uppercase tracking-widest mb-2">
                // QUEUEING MODEL (480 RPS + NODE-2 FAULT)
              </div>
              <h2 className="font-display font-black text-3xl sm:text-4xl uppercase text-[#f2efe9] mb-4">
                MODELLED LATENCY BENCHMARK
              </h2>

              <div tabIndex={0} className="border border-[#222220] overflow-x-auto custom-scrollbar">
                <table className="w-full min-w-[420px] text-left font-mono text-[11px] sm:text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-[#222220] bg-[#0b0b0b] text-[#88857e] text-[10px] sm:text-[11px]">
                      <th scope="col" className="py-3 px-2.5 sm:px-3">POLICY</th>
                      <th scope="col" className="py-3 px-2 sm:px-3">P50</th>
                      <th scope="col" className="py-3 px-2 sm:px-3">P95</th>
                      <th scope="col" className="py-3 px-2 sm:px-3">ERR%</th>
                      <th scope="col" className="py-3 px-2 sm:px-3">FAIRNESS</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#222220]">
                    {MODELLED_BENCHMARK.map((row) => {
                      const highlighted = row.algorithm === "fuzzload";
                      return (
                        <tr
                          key={row.algorithm}
                          className={
                            highlighted
                              ? "bg-[#ff5500]/15 text-[#f2efe9] font-bold"
                              : "text-[#88857e] hover:bg-[#111111]"
                          }
                        >
                          <td className="py-3 px-2.5 sm:px-3 text-[#f2efe9] whitespace-nowrap uppercase">{row.label}</td>
                          <td className="py-3 px-2 sm:px-3 whitespace-nowrap">{row.p50_latency_ms.toFixed(1)} ms</td>
                          <td className={`py-3 px-2 sm:px-3 whitespace-nowrap ${highlighted ? "text-[#00e676]" : ""}`}>
                            {row.p95_latency_ms.toFixed(1)} ms
                          </td>
                          <td className="py-3 px-2 sm:px-3 whitespace-nowrap">{row.error_rate_pct.toFixed(2)}%</td>
                          <td className="py-3 px-2 sm:px-3 whitespace-nowrap">{row.jains_fairness.toFixed(3)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="mt-6 pt-4 border-t border-[#222220] flex flex-wrap items-center justify-between gap-2 font-mono text-xs">
              <span className="text-[#88857e]">
                Fixed routing vectors per policy. Reproduce: `python bench/run_benchmark.py`
              </span>
              <Link href="/dashboard" className="text-[#ff5500] font-bold hover:underline">
                RUN LIVE IN CONSOLE →
              </Link>
            </div>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
