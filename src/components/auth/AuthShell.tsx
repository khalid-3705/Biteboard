import type { ReactNode } from "react";
import { ReceiptIcon, ShieldCheckIcon, StarIcon } from "../Icons";
import { Stars } from "../Stars";

/** Split-screen layout shared by the login and signup pages. */
export function AuthShell({
  eyebrow,
  title,
  subtitle,
  children,
  footer,
}: {
  eyebrow: string;
  title: string;
  subtitle: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <div className="container-page py-8 sm:py-12">
      <div className="mx-auto grid max-w-5xl overflow-hidden rounded-[2rem] border border-line bg-white shadow-[var(--shadow-pop)] lg:grid-cols-2">
        {/* Brand panel */}
        <aside className="relative hidden overflow-hidden bg-ink p-10 text-white lg:flex lg:flex-col lg:justify-between">
          <div aria-hidden className="pointer-events-none absolute inset-0">
            <div className="absolute -right-16 -top-20 h-72 w-72 rounded-full bg-flame/40 blur-3xl" />
            <div className="absolute -bottom-24 -left-16 h-72 w-72 rounded-full bg-ember/25 blur-3xl" />
            <div className="absolute inset-0 bg-dots opacity-20" />
          </div>

          <div className="relative">
            <p className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.06] px-3 py-1.5 text-[11px] font-bold uppercase tracking-[0.18em] text-ember">
              BiteBoard · Bengaluru
            </p>
            <h2 className="mt-5 font-display text-[38px] font-black leading-[1.06] tracking-tight">
              Don&apos;t just order food.
              <br />
              <span className="text-ember">Know what you&apos;re ordering.</span>
            </h2>
            <p className="mt-4 max-w-sm text-sm leading-relaxed text-white/70">
              One account for discovering restaurants, ordering from them and sharing verified
              reviews that help the next hungry person decide.
            </p>

            <ul className="mt-8 space-y-4 text-sm">
              <li className="flex items-start gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/10 text-ember">
                  <ShieldCheckIcon size={18} />
                </span>
                <span>
                  <span className="block font-bold">Reviews you can trust</span>
                  <span className="mt-0.5 block text-xs leading-relaxed text-white/60">
                    Only customers with a delivered order can review it — one review per order.
                  </span>
                </span>
              </li>
              <li className="flex items-start gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/10 text-ember">
                  <StarIcon size={18} />
                </span>
                <span>
                  <span className="block font-bold">Ratings you can open up</span>
                  <span className="mt-0.5 block text-xs leading-relaxed text-white/60">
                    Full 1–5 star breakdowns, sortable and filterable by rating or photos.
                  </span>
                </span>
              </li>
              <li className="flex items-start gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/10 text-ember">
                  <ReceiptIcon size={18} />
                </span>
                <span>
                  <span className="block font-bold">Order and review in one place</span>
                  <span className="mt-0.5 block text-xs leading-relaxed text-white/60">
                    Track your order, confirm delivery and post your review in a few taps.
                  </span>
                </span>
              </li>
            </ul>
          </div>

          <figure className="relative mt-10 rounded-3xl border border-white/10 bg-white/[0.06] p-5 backdrop-blur">
            <Stars value={5} size={14} />
            <blockquote className="mt-3 text-sm leading-relaxed text-white/80">
              &ldquo;I check the rating breakdown on BiteBoard before ordering anywhere new. It&apos;s
              the only place where I know the reviews came from people who actually ate there.&rdquo;
            </blockquote>
            <figcaption className="mt-3 text-xs font-semibold text-white/55">
              Ananya R. · Indiranagar, Bengaluru
            </figcaption>
          </figure>
        </aside>

        {/* Form panel */}
        <div className="p-6 sm:p-10">
          <p className="eyebrow">{eyebrow}</p>
          <h1 className="mt-2 font-display text-3xl font-black tracking-tight text-ink sm:text-4xl">
            {title}
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-ink-soft">{subtitle}</p>
          <div className="mt-7">{children}</div>
          {footer}
        </div>
      </div>
    </div>
  );
}
