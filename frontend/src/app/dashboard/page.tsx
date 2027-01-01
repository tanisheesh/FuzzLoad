import { DashboardConsole } from "@/components/dashboard/dashboard-console";
import { Navbar } from "@/components/navbar";
import { SiteFooter } from "@/components/site-footer";
import { pageMetadata } from "@/lib/site";

export const metadata = pageMetadata(
  "/dashboard",
  "Live Cluster Console and Chaos Testing",
  "Inject CPU, memory, I/O, and offline faults into a 4-node cluster, switch between five routing policies, and watch P95 latency and routing weights react live.",
);

export default function DashboardPage() {
  return (
    <div className="min-h-screen flex flex-col overflow-x-hidden">
      <Navbar />
      <DashboardConsole />
      <SiteFooter />
    </div>
  );
}
