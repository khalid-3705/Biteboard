"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";
import { SearchIcon } from "@/components/Icons";
import { cn } from "@/lib/format";

export type HomeFilterParams = {
  q?: string;
  cuisine?: string;
  sort?: string;
  price?: string;
};

function buildQuery(params: HomeFilterParams): string {
  const usp = new URLSearchParams();
  if (params.q) usp.set("q", params.q);
  if (params.cuisine) usp.set("cuisine", params.cuisine);
  if (params.sort && params.sort !== "recommended") usp.set("sort", params.sort);
  if (params.price) usp.set("price", params.price);
  const qs = usp.toString();
  return qs ? `/?${qs}` : "/";
}

/** Big search box used in the hero (and reused on empty states). */
export function HeroSearch({
  initialQuery = "",
  params,
  compact = false,
}: {
  initialQuery?: string;
  params: HomeFilterParams;
  compact?: boolean;
}) {
  const router = useRouter();
  const [value, setValue] = useState(initialQuery);
  const [pending, startTransition] = useTransition();

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const q = value.trim().slice(0, 80);
    const url = buildQuery({ ...params, q: q || undefined });
    startTransition(() => {
      router.push(`${url}#discover`);
    });
  }

  return (
    <form onSubmit={onSubmit} role="search" className="w-full">
      <div
        className={cn(
          "flex items-center gap-2 rounded-full border border-line bg-white p-1.5 shadow-[var(--shadow-card)] transition-colors focus-within:border-flame",
          compact ? "h-12 pl-4" : "h-14 pl-5"
        )}
      >
        <SearchIcon size={20} className="shrink-0 text-muted" />
        <label className="min-w-0 flex-1">
          <span className="sr-only">Search restaurants, cuisines or dishes</span>
          <input
            value={value}
            onChange={(e) => setValue(e.target.value)}
            placeholder="Search a restaurant, cuisine or dish…"
            className="h-full w-full bg-transparent pr-2 text-[15px] text-ink outline-none placeholder:text-muted/80"
            enterKeyHint="search"
          />
        </label>
        <button
          type="submit"
          disabled={pending}
          className="inline-flex h-full shrink-0 items-center rounded-full bg-flame px-5 text-sm font-bold text-white transition-colors hover:bg-flame-dark disabled:opacity-70 sm:px-7"
        >
          {pending ? "Searching…" : "Search"}
        </button>
      </div>
    </form>
  );
}

/** Select that updates one filter param in the URL without losing the others. */
export function FilterSelect({
  name,
  value,
  options,
  params,
  ariaLabel,
}: {
  name: "sort" | "price";
  value: string;
  options: ReadonlyArray<{ value: string; label: string }>;
  params: HomeFilterParams;
  ariaLabel: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  return (
    <label className="relative inline-flex items-center">
      <span className="sr-only">{ariaLabel}</span>
      <select
        value={value}
        disabled={pending}
        aria-label={ariaLabel}
        onChange={(e) => {
          const next = { ...params, [name]: e.target.value || undefined };
          const url = buildQuery(next);
          startTransition(() => {
            router.push(url, { scroll: false });
          });
        }}
        className="h-11 appearance-none rounded-full border border-line bg-white pl-4 pr-10 text-sm font-semibold text-ink shadow-sm outline-none transition-colors hover:border-flame/50 focus:border-flame disabled:opacity-60"
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      <svg
        aria-hidden
        viewBox="0 0 24 24"
        className="pointer-events-none absolute right-3.5 h-4 w-4 text-muted"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M6 9l6 6 6-6" />
      </svg>
    </label>
  );
}
