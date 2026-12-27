"use client";

import Link from "next/link";
import { formatINR } from "@/lib/format";
import { useCart } from "../CartProvider";
import { ArrowRightIcon, BagIcon, ShieldCheckIcon } from "../Icons";

function useRestaurantCart(restaurantId: number) {
  const cart = useCart();
  const belongs = cart.restaurantId === restaurantId;
  const lines = belongs ? cart.items : [];
  const count = lines.reduce((sum, l) => sum + l.quantity, 0);
  const subtotal = lines.reduce((sum, l) => sum + l.price * l.quantity, 0);
  return { cart, belongs, lines, count, subtotal };
}

/** Sticky cart summary shown in the desktop sidebar of a restaurant page. */
export function RestaurantCartPanel({ restaurantId }: { restaurantId: number }) {
  const { cart, belongs, lines, count, subtotal } = useRestaurantCart(restaurantId);

  if (lines.length === 0) {
    return (
      <div className="rounded-3xl border border-line bg-white p-5 shadow-[var(--shadow-card)]">
        <div className="flex items-center gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-cream text-ink-soft">
            <BagIcon size={22} />
          </span>
          <div>
            <p className="text-sm font-bold text-ink">Your cart is empty</p>
            <p className="text-xs text-muted">
              {belongs
                ? "Add dishes from the menu to get started."
                : cart.restaurantName
                  ? `You have items from ${cart.restaurantName}.`
                  : "Add dishes from the menu to get started."}
            </p>
          </div>
        </div>
        {belongs && cart.items.length > 0 && (
          <Link
            href="/cart"
            className="mt-4 inline-flex text-xs font-semibold text-flame hover:underline"
          >
            View current cart →
          </Link>
        )}
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-3xl border border-line bg-white shadow-[var(--shadow-card)]">
      <div className="border-b border-dashed border-line px-5 py-4">
        <p className="eyebrow">Your order</p>
        <p className="mt-1 text-sm text-ink-soft">
          <span className="font-bold text-ink">{count}</span> {count === 1 ? "item" : "items"} from{" "}
          <span className="font-semibold">{cart.restaurantName}</span>
        </p>
      </div>
      <ul className="max-h-[280px] space-y-3 overflow-y-auto px-5 py-4">
        {lines.map((line) => (
          <li key={line.itemId} className="flex items-start justify-between gap-3 text-sm">
            <span className="min-w-0 flex-1 leading-snug text-ink-soft">
              <span className="font-semibold text-ink">{line.quantity}×</span> {line.name}
              {line.availability !== "available" && (
                <span className="ml-1 text-xs font-semibold text-danger">(unavailable)</span>
              )}
            </span>
            <span className="shrink-0 font-semibold tabular-nums text-ink">
              {formatINR(line.price * line.quantity)}
            </span>
          </li>
        ))}
      </ul>
      <div className="border-t border-dashed border-line px-5 py-4">
        <div className="flex items-center justify-between text-sm">
          <span className="font-semibold text-ink-soft">Item total</span>
          <span className="font-display text-xl font-black text-ink">{formatINR(subtotal)}</span>
        </div>
        <p className="mt-1 text-[11px] text-muted">
          Delivery fee and taxes are calculated at checkout.
        </p>
        <Link
          href="/checkout"
          className="mt-4 flex h-12 items-center justify-center gap-2 rounded-full bg-flame text-sm font-bold text-white transition-colors hover:bg-flame-dark"
        >
          Checkout
          <ArrowRightIcon size={17} />
        </Link>
        <Link
          href="/cart"
          className="mt-2 flex h-11 items-center justify-center rounded-full border border-line text-sm font-semibold text-ink-soft transition-colors hover:border-flame hover:text-flame"
        >
          View full cart
        </Link>
        <p className="mt-3 flex items-center justify-center gap-1.5 text-[11px] text-muted">
          <ShieldCheckIcon size={13} className="text-basil" />
          Pay on delivery or by card
        </p>
      </div>
    </div>
  );
}

/** Fixed bottom bar on mobile once the cart has items from this restaurant. */
export function RestaurantCartBar({ restaurantId }: { restaurantId: number }) {
  const { lines, count, subtotal } = useRestaurantCart(restaurantId);
  if (lines.length === 0) return null;

  return (
    <div className="animate-slide-up fixed inset-x-0 bottom-0 z-40 border-t border-line bg-white/95 px-4 py-3 backdrop-blur-md lg:hidden">
      <div className="mx-auto flex max-w-3xl items-center justify-between gap-4">
        <div className="min-w-0">
          <p className="text-sm font-extrabold text-ink">
            {count} {count === 1 ? "item" : "items"} · {formatINR(subtotal)}
          </p>
          <p className="truncate text-xs text-muted">plus delivery &amp; taxes</p>
        </div>
        <Link
          href="/cart"
          className="inline-flex h-11 shrink-0 items-center gap-2 rounded-full bg-flame px-5 text-sm font-bold text-white transition-colors hover:bg-flame-dark"
        >
          View cart
          <ArrowRightIcon size={16} />
        </Link>
      </div>
    </div>
  );
}
