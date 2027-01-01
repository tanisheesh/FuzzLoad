import { Navbar } from "@/components/navbar";
import { HttpProber } from "@/components/playground/http-prober";
import { SiteFooter } from "@/components/site-footer";
import { pageMetadata } from "@/lib/site";

export const metadata = pageMetadata(
  "/playground",
  "HTTP Prober and Gateway Config Generator",
  "Measure P50 and P95 latency for up to eight public URLs from the server, turn the results into routing weights, and copy Go, Python, CLI, or Docker config.",
);

export default function PlaygroundPage() {
  return (
    <div className="min-h-screen flex flex-col overflow-x-hidden">
      <Navbar />
      <HttpProber />
      <SiteFooter />
    </div>
  );
}
