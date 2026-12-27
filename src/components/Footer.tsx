import Link from "next/link";
import { LogoMark } from "./Logo";
import { ShieldCheckIcon, StarIcon, StoreIcon } from "./Icons";

const CUISINES = [
  { label: "Biryani", value: "Biryani" },
  { label: "South Indian", value: "South Indian" },
  { label: "Pizza", value: "Pizza" },
  { label: "Burgers", value: "Burgers" },
  { label: "North Indian", value: "North Indian" },
  { label: "Desserts", value: "Desserts" },
];

export function Footer() {
  return (
    <footer className="mt-20 border-t border-line bg-white">
      <div className="container-page py-12">
        <div className="grid gap-10 md:grid-cols-12">
          <div className="md:col-span-5">
            <div className="flex items-center gap-2.5">
              <LogoMark size={34} />
              <span className="font-display text-[22px] font-black tracking-tight text-ink">
                Bite<span className="text-flame">Board</span>
              </span>
            </div>
            <p className="mt-4 max-w-sm text-sm leading-relaxed text-ink-soft">
              Don&apos;t just order food. Know what you&apos;re ordering. Real reviews from real
              orders, transparent rating breakdowns and honest menus — all in one place.
            </p>
            <div className="mt-5 flex flex-wrap gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-basil-soft px-3 py-1.5 text-xs font-semibold text-basil">
                <ShieldCheckIcon size={14} /> Verified-purchase reviews
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-flame-soft px-3 py-1.5 text-xs font-semibold text-flame-dark">
                <StarIcon size={13} /> 1–5 star breakdowns
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-cream px-3 py-1.5 text-xs font-semibold text-ink-soft">
                <StoreIcon size={14} /> Bengaluru
              </span>
            </div>
          </div>

          <div className="md:col-span-3">
            <h3 className="text-xs font-bold uppercase tracking-[0.16em] text-muted">Cuisines</h3>
            <ul className="mt-4 grid grid-cols-2 gap-x-4 gap-y-2.5 text-sm">
              {CUISINES.map((c) => (
                <li key={c.value}>
                  <Link
                    href={`/?cuisine=${encodeURIComponent(c.value)}#discover`}
                    className="text-ink-soft transition-colors hover:text-flame"
                  >
                    {c.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div className="md:col-span-2">
            <h3 className="text-xs font-bold uppercase tracking-[0.16em] text-muted">Your account</h3>
            <ul className="mt-4 space-y-2.5 text-sm">
              <li>
                <Link href="/orders" className="text-ink-soft transition-colors hover:text-flame">
                  My orders
                </Link>
              </li>
              <li>
                <Link href="/account" className="text-ink-soft transition-colors hover:text-flame">
                  My reviews
                </Link>
              </li>
              <li>
                <Link href="/cart" className="text-ink-soft transition-colors hover:text-flame">
                  Cart
                </Link>
              </li>
              <li>
                <Link href="/signup" className="text-ink-soft transition-colors hover:text-flame">
                  Create account
                </Link>
              </li>
            </ul>
          </div>

          <div className="md:col-span-2">
            <h3 className="text-xs font-bold uppercase tracking-[0.16em] text-muted">
              How reviews work
            </h3>
            <ul className="mt-4 space-y-3 text-sm leading-snug text-ink-soft">
              <li>Only customers with a delivered order can review it.</li>
              <li>One review per order, editable any time.</li>
              <li>Every review can be reported for moderation.</li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col gap-3 border-t border-line pt-6 text-xs text-muted sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} BiteBoard. Built for hungry people in Bengaluru.</p>
          <p>
            Photos via Unsplash · Prices in INR · This is an MVP build — card payments are simulated.
          </p>
        </div>
      </div>
    </footer>
  );
}
