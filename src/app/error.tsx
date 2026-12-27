"use client";

import Link from "next/link";
import { useEffect } from "react";
import { AlertIcon, ArrowRightIcon } from "@/components/Icons";

export default function ErrorBoundary({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Page error:", error);
  }, [error]);

  return (
    <div className="container-page py-16 sm:py-24">
      <div className="card relative mx-auto max-w-xl overflow-hidden px-6 py-14 text-center sm:px-10">
        <div
          aria-hidden
          className="pointer-events-none absolute -right-16 -top-16 h-52 w-52 rounded-full bg-danger/10 blur-3xl"
        />
        <div className="relative">
          <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-danger-soft text-danger">
            <AlertIcon size={28} />
          </span>
          <p className="mt-5 text-xs font-bold uppercase tracking-[0.2em] text-flame">
            Something went wrong
          </p>
          <h1 className="mt-2 font-display text-4xl font-black tracking-tight text-ink sm:text-5xl">
            We hit a snag in the kitchen
          </h1>
          <p className="mx-auto mt-3 max-w-md text-[15px] leading-relaxed text-ink-soft">
            This page couldn&apos;t load properly — it&apos;s not you, it&apos;s us. Give it another
            try, and if it keeps happening, head back to Discover.
          </p>
          {error.digest && (
            <p className="mt-3 text-xs text-muted">Error reference: {error.digest}</p>
          )}
          <div className="mt-7 flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={reset}
              className="inline-flex h-12 items-center rounded-full bg-flame px-6 text-sm font-bold text-white transition-colors hover:bg-flame-dark"
            >
              Try again
            </button>
            <Link
              href="/"
              className="inline-flex h-12 items-center gap-2 rounded-full border border-line bg-white px-6 text-sm font-semibold text-ink transition-colors hover:border-flame"
            >
              Back to Discover
              <ArrowRightIcon size={16} />
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
