import Link from "next/link";
import { ArrowRightIcon, SearchIcon } from "@/components/Icons";

export default function NotFound() {
  return (
    <div className="container-page py-16 sm:py-24">
      <div className="card relative mx-auto max-w-xl overflow-hidden px-6 py-14 text-center sm:px-10">
        <div
          aria-hidden
          className="pointer-events-none absolute -right-16 -top-16 h-52 w-52 rounded-full bg-flame/10 blur-3xl"
        />
        <div
          aria-hidden
          className="pointer-events-none absolute -bottom-20 -left-16 h-52 w-52 rounded-full bg-ember/25 blur-3xl"
        />
        <div className="relative">
          <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-flame-soft text-flame">
            <SearchIcon size={28} />
          </span>
          <p className="mt-5 text-xs font-bold uppercase tracking-[0.2em] text-flame">404 · Off the menu</p>
          <h1 className="mt-2 font-display text-4xl font-black tracking-tight text-ink sm:text-5xl">
            We couldn&apos;t find that page
          </h1>
          <p className="mx-auto mt-3 max-w-md text-[15px] leading-relaxed text-ink-soft">
            The page you&apos;re looking for may have been removed, renamed, or the link might be
            broken. Let&apos;s get you back to something delicious.
          </p>
          <div className="mt-7 flex flex-wrap justify-center gap-3">
            <Link
              href="/#discover"
              className="inline-flex h-12 items-center gap-2 rounded-full bg-flame px-6 text-sm font-bold text-white transition-colors hover:bg-flame-dark"
            >
              Discover restaurants
              <ArrowRightIcon size={17} />
            </Link>
            <Link
              href="/orders"
              className="inline-flex h-12 items-center rounded-full border border-line bg-white px-6 text-sm font-semibold text-ink transition-colors hover:border-flame"
            >
              My orders
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
