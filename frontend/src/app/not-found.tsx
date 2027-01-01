import type { Metadata } from "next";
import Link from "next/link";
import { Navbar } from "@/components/navbar";
import { SiteFooter } from "@/components/site-footer";

export const metadata: Metadata = {
  title: "Page Not Found",
  description: "The requested page could not be found.",
  robots: { index: false, follow: true },
};

export default function NotFound() {
  return (
    <div className="min-h-screen flex flex-col overflow-x-hidden">
      <Navbar />
      <main className="flex-1 w-full max-w-xl mx-auto px-6 py-16 flex flex-col justify-center">
        <p className="font-mono text-xs uppercase tracking-widest text-[#ff5500]">404 // No route to host</p>
        <h1 className="mt-3 font-display font-black text-5xl uppercase text-[#f2efe9]">This page does not exist</h1>
        <p className="mt-3 text-sm leading-6 text-[#88857e]">The link may be outdated, or the page may have moved.</p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link href="/" className="brutal-btn brutal-btn-primary">
            Back to home
          </Link>
          <Link href="/dashboard" className="brutal-btn">
            Open console
          </Link>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
