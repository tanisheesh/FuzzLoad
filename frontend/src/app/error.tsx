"use client";

import Link from "next/link";

interface ErrorPageProps {
  error: Error & { digest?: string };
  reset: () => void;
}

export default function ErrorPage({ error, reset }: ErrorPageProps) {
  return (
    <main className="min-h-screen w-full max-w-xl mx-auto px-6 py-16 flex flex-col justify-center">
      <p className="font-mono text-xs uppercase tracking-widest text-[#ffb300]">500 // Application error</p>
      <h1 className="mt-3 font-display font-black text-5xl uppercase text-[#f2efe9]">Something went wrong</h1>
      <p className="mt-3 text-sm leading-6 text-[#88857e]">
        An unexpected error interrupted this view. Try again, or return to the homepage.
      </p>
      {error.digest ? <p className="mt-2 font-mono text-xs text-[#88857e]">Reference: {error.digest}</p> : null}
      <div className="mt-8 flex flex-wrap gap-3">
        <button type="button" onClick={reset} className="brutal-btn brutal-btn-primary">
          Try again
        </button>
        <Link href="/" className="brutal-btn">
          Back to home
        </Link>
      </div>
    </main>
  );
}
