import type { ReactNode } from "react";
import { Navbar } from "@/components/navbar";
import { SiteFooter } from "@/components/site-footer";

interface LegalPageProps {
  title: string;
  updated: string;
  children: ReactNode;
}

export function LegalPage({ title, updated, children }: LegalPageProps) {
  return (
    <div className="min-h-screen flex flex-col overflow-x-hidden">
      <Navbar />
      <main className="flex-1 w-full max-w-3xl mx-auto px-4 sm:px-6 py-10 sm:py-14 space-y-8 text-sm leading-7 text-[#88857e]">
        <div>
          <h1 className="font-display font-black text-4xl sm:text-5xl uppercase text-[#f2efe9]">{title}</h1>
          <p className="mt-2 font-mono text-xs">
            Last updated: {updated} · Applies to fuzzload.tanisheesh.in
          </p>
        </div>
        {children}
      </main>
      <SiteFooter />
    </div>
  );
}
