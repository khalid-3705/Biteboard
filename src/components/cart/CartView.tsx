"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { cn, formatINR, round2, TAX_RATE } from "@/lib/format";
import { useCart } from "../CartProvider";
import {
  AlertIcon,
  ArrowLeftIcon,
  ArrowRightIcon,
  BagIcon,
  BikeIcon,
  MinusIcon,
  PlusIcon,
  ShieldCheckIcon,
  TrashIcon,
  VegMark,
} from "../Icons";
import { useToast } from "../ToastProvider";
import { ConfirmDialog } from "../ui/ConfirmDialog";

export function CartView({ isLoggedIn }: { isLoggedIn: boolean }) {
  const cart = useCart();
  const { toast } = useToast();
  const syncedRef = useRef(false);
  const [syncing, setSyncing] = useState(true);
  const [confirmClear, setConfirmClear] = useState(false);

  const hasItems = cart.hydrated && cart.items.length > 0;

  // Pull live prices, stock and restaurant status from the server on entry.
  useEffect(() => {
    if (!cart.hydrated || syncedRef.current) return;
    if (cart.items.length === 0 || cart.restaurantId === null) return;
    syncedRef.current = true;
    const snapshot = {
      restaurantId: cart.restaurantId,
      items: cart.items.map((i) => ({ itemId: i.itemId, quantity: i.quantity })),
    };
    void cart.syncWithServer(snapshot).finally(() => setSyncing(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cart.hydrated]);

  const unavailableItems = useMemo(
    () => cart.items.filter((i) => i.availability !== "available"),
    [cart.items]
  );
  const unavailableCount = unavailableItems.reduce((sum, i) => sum + i.quantity, 0);

  const tax = round2(cart.subtotal * TAX_RATE);
  const deliveryFee = cart.deliveryFee;
  const total = round2(cart.subtotal + deliveryFee + tax);

  const blockedReason = !cart.restaurantAvailable
    ? "This restaurant is currently closed and not accepting orders."
    : unavailableItems.length > 0
      ? `${unavailableItems.length} ${unavailableItems.length === 1 ? "item is" : "items are"} out of stock. Remove ${unavailableItems.length === 1 ? "it" : "them"} to continue.`
      : null;

  function removeUnavailable() {
    for (const item of unavailableItems) cart.removeItem(item.itemId);
    toast("Unavailable items removed from your cart.", "info");
  }

  if (!cart.hydrated) {
    return (
      <div className="container-page py-10">
        <div className="h-8 w-48 animate-pulse rounded-full bg-cream-dark" />
        <div className="mt-8 grid gap-6 lg:grid-cols-12">
          <div className="h-72 animate-pulse rounded-3xl bg-white lg:col-span-8" />
          <div className="h-72 animate-pulse rounded-3xl bg-white lg:col-span-4" />
        </div>
      </div>
    );
  }

  if (!hasItems) {
    return (
      <div className="container-page py-12 sm:py-16">
        <div className="card mx-auto flex max-w-xl flex-col items-center px-6 py-14 text-center">
          <span className="flex h-20 w-20 items-center justify-center rounded-full bg-flame-soft text-flame">
            <BagIcon size={36} />
          </span>
          <h1 className="mt-5 font-display text-3xl font-black tracking-tight text-ink">
            Your cart is empty
          </h1>
          <p className="mt-2 max-w-sm text-sm leading-relaxed text-ink-soft">
            Hungry? Browse Bengaluru&apos;s best-reviewed kitchens, pick your dishes and come back
            here when you&apos;re ready.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link
              href="/#discover"
              className="inline-flex h-12 items-center gap-2 rounded-full bg-flame px-6 text-sm font-bold text-white transition-colors hover:bg-flame-dark"
            >
              Browse restaurants
              <ArrowRightIcon size={17} />
            </Link>
            {isLoggedIn && (
              <Link
                href="/orders"
                className="inline-flex h-12 items-center rounded-full border border-line bg-white px-6 text-sm font-semibold text-ink transition-colors hover:border-flame"
              >
                View my orders
              </Link>
            )}
          </div>
        </div>
      </div>
    );
  }

  const checkoutHref = isLoggedIn
    ? "/checkout"
    : `/login?next=${encodeURIComponent("/checkout")}`;

  return (
    <div className="container-page py-8 sm:py-10">
      <Link
        href={cart.restaurantSlug ? `/restaurants/${cart.restaurantSlug}` : "/#discover"}
        className="inline-flex items-center gap-2 text-sm font-semibold text-ink-soft transition-colors hover:text-flame"
      >
        <ArrowLeftIcon size={16} />
        {cart.restaurantSlug ? `Back to ${cart.restaurantName || "restaurant"}` : "Browse restaurants"}
      </Link>

      <div className="mt-4 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow">Cart</p>
          <h1 className="mt-2 font-display text-4xl font-black tracking-tight text-ink sm:text-5xl">
            Your order
          </h1>
          <p className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-ink-soft">
            <span>
              {cart.count} {cart.count === 1 ? "item" : "items"} from
            </span>
            {cart.restaurantSlug ? (
              <Link
                href={`/restaurants/${cart.restaurantSlug}`}
                className="font-bold text-ink underline decoration-line-dark decoration-2 underline-offset-4 transition-colors hover:text-flame hover:decoration-flame"
              >
                {cart.restaurantName}
              </Link>
            ) : (
              <span className="font-bold text-ink">{cart.restaurantName}</span>
            )}
            {syncing && (
              <span className="inline-flex items-center gap-1.5 text-xs text-muted" role="status">
                <span className="h-3 w-3 animate-spin rounded-full border-2 border-line-dark border-t-flame" />
                Checking live prices…
              </span>
            )}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setConfirmClear(true)}
          className="inline-flex h-10 items-center gap-1.5 rounded-full border border-line bg-white px-4 text-xs font-semibold text-muted transition-colors hover:border-danger/40 hover:text-danger"
        >
          <TrashIcon size={14} />
          Clear cart
        </button>
      </div>

      {!cart.restaurantAvailable && (
        <div
          role="alert"
          className="mt-6 flex flex-col gap-3 rounded-2xl border border-danger/25 bg-danger-soft px-4 py-4 text-sm text-danger sm:flex-row sm:items-center sm:justify-between"
        >
          <p className="flex items-start gap-2.5 leading-relaxed">
            <AlertIcon size={19} className="mt-0.5 shrink-0" />
            <span>
              <strong className="font-bold">{cart.restaurantName} is currently closed</strong> and
              isn&apos;t accepting orders right now. Keep your items for later or explore another
              kitchen.
            </span>
          </p>
          <Link
            href="/#discover"
            className="inline-flex h-10 shrink-0 items-center justify-center rounded-full bg-white px-4 text-xs font-bold text-danger shadow-sm transition-colors hover:bg-danger hover:text-white"
          >
            Browse open restaurants
          </Link>
        </div>
      )}

      {unavailableItems.length > 0 && cart.restaurantAvailable && (
        <div
          role="alert"
          className="mt-6 flex flex-col gap-3 rounded-2xl border border-[#f0d190] bg-[#fff8e6] px-4 py-4 text-sm text-[#7a4d00] sm:flex-row sm:items-center sm:justify-between"
        >
          <p className="flex items-start gap-2.5 leading-relaxed">
            <AlertIcon size={19} className="mt-0.5 shrink-0" />
            <span>
              <strong className="font-bold">
                {unavailableItems.map((i) => i.name).join(", ")}{" "}
                {unavailableItems.length === 1 ? "is" : "are"} out of stock
              </strong>{" "}
              right now. Remove {unavailableItems.length === 1 ? "it" : "them"} to place your order.
            </span>
          </p>
          <button
            type="button"
            onClick={removeUnavailable}
            className="inline-flex h-10 shrink-0 items-center justify-center rounded-full bg-[#7a4d00] px-4 text-xs font-bold text-white transition-colors hover:bg-ink"
          >
            Remove unavailable
          </button>
        </div>
      )}

      <div className="mt-7 grid items-start gap-6 lg:grid-cols-12">
        {/* Items */}
        <section aria-label="Cart items" className="card overflow-hidden lg:col-span-8">
          <ul className="divide-y divide-line">
            {cart.items.map((item) => {
              const unavailable = item.availability !== "available";
              const lineTotal = round2(item.price * item.quantity);
              return (
                <li
                  key={item.itemId}
                  className={cn(
                    "flex gap-3 p-4 sm:gap-5 sm:p-5",
                    unavailable && "bg-danger-soft/40"
                  )}
                >
                  <div className="h-20 w-20 shrink-0 overflow-hidden rounded-2xl bg-cream-dark sm:h-24 sm:w-24">
                    {item.imageUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={item.imageUrl}
                        alt={item.name}
                        className={cn("h-full w-full object-cover", unavailable && "opacity-50 grayscale")}
                      />
                    ) : (
                      <span className="flex h-full w-full items-center justify-center text-muted">
                        <BagIcon size={26} />
                      </span>
                    )}
                  </div>

                  <div className="flex min-w-0 flex-1 flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <VegMark isVeg={item.isVeg} size={14} />
                        <h2 className="truncate text-[15px] font-bold text-ink">{item.name}</h2>
                      </div>
                      <p className="mt-1 text-sm text-ink-soft">{formatINR(item.price)} each</p>
                      {unavailable ? (
                        <span className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-danger px-2.5 py-1 text-[11px] font-bold text-white">
                          <AlertIcon size={12} />
                          Currently unavailable
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => cart.removeItem(item.itemId)}
                          className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-muted transition-colors hover:text-danger"
                        >
                          <TrashIcon size={13} />
                          Remove
                        </button>
                      )}
                    </div>

                    <div className="flex shrink-0 items-center justify-between gap-4 sm:flex-col sm:items-end sm:gap-2.5">
                      {unavailable ? (
                        <button
                          type="button"
                          onClick={() => cart.removeItem(item.itemId)}
                          className="inline-flex h-10 items-center rounded-full border border-danger/30 bg-white px-4 text-xs font-bold text-danger transition-colors hover:bg-danger hover:text-white"
                        >
                          Remove item
                        </button>
                      ) : (
                        <div
                          className="flex h-10 items-center rounded-full border border-line bg-white p-1"
                          role="group"
                          aria-label={`Quantity for ${item.name}`}
                        >
                          <button
                            type="button"
                            onClick={() => cart.setQuantity(item.itemId, item.quantity - 1)}
                            aria-label={`Decrease ${item.name} quantity`}
                            className="flex h-8 w-8 items-center justify-center rounded-full text-ink transition-colors hover:bg-cream"
                          >
                            <MinusIcon size={15} />
                          </button>
                          <span
                            className="w-8 text-center text-sm font-extrabold tabular-nums text-ink"
                            aria-live="polite"
                          >
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() => cart.setQuantity(item.itemId, item.quantity + 1)}
                            disabled={item.quantity >= 20}
                            aria-label={`Increase ${item.name} quantity`}
                            className="flex h-8 w-8 items-center justify-center rounded-full text-ink transition-colors hover:bg-cream disabled:opacity-40"
                          >
                            <PlusIcon size={15} />
                          </button>
                        </div>
                      )}
                      <p
                        className={cn(
                          "font-display text-lg font-black tabular-nums",
                          unavailable ? "text-muted line-through" : "text-ink"
                        )}
                      >
                        {formatINR(lineTotal)}
                      </p>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-dashed border-line bg-cream/50 px-5 py-4">
            <p className="text-xs text-muted">
              Prices and availability are re-checked by the server when you place your order.
            </p>
            {cart.restaurantSlug && cart.restaurantAvailable && (
              <Link
                href={`/restaurants/${cart.restaurantSlug}#menu`}
                className="inline-flex items-center gap-1.5 text-sm font-bold text-flame transition-colors hover:text-flame-dark"
              >
                <PlusIcon size={15} />
                Add more items
              </Link>
            )}
          </div>
        </section>

        {/* Bill */}
        <aside className="lg:sticky lg:top-24 lg:col-span-4">
          <div className="card p-5 sm:p-6">
            <p className="eyebrow">Bill details</p>
            <h2 className="mt-1.5 font-display text-2xl font-black tracking-tight text-ink">
              Order summary
            </h2>

            <dl className="mt-5 space-y-3 text-sm">
              <div className="flex items-center justify-between gap-4">
                <dt className="text-ink-soft">
                  Item total
                  <span className="ml-1 text-xs text-muted">({cart.count} {cart.count === 1 ? "item" : "items"})</span>
                </dt>
                <dd className="font-semibold tabular-nums text-ink">{formatINR(cart.subtotal)}</dd>
              </div>
              <div className="flex items-center justify-between gap-4">
                <dt className="flex items-center gap-1.5 text-ink-soft">
                  <BikeIcon size={16} className="text-muted" />
                  Delivery fee
                </dt>
                <dd className="font-semibold tabular-nums text-ink">
                  {deliveryFee === 0 ? (
                    <span className="font-bold text-basil">FREE</span>
                  ) : (
                    formatINR(deliveryFee)
                  )}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-4">
                <dt className="text-ink-soft">
                  GST <span className="text-xs text-muted">(5%)</span>
                </dt>
                <dd className="font-semibold tabular-nums text-ink">{formatINR(tax)}</dd>
              </div>
              <div className="flex items-center justify-between gap-4 border-t border-dashed border-line pt-3.5">
                <dt className="font-display text-lg font-black text-ink">To pay</dt>
                <dd className="font-display text-2xl font-black tabular-nums text-ink">
                  {formatINR(total)}
                </dd>
              </div>
            </dl>

            {blockedReason ? (
              <>
                <button
                  type="button"
                  disabled
                  className="mt-5 flex h-12 w-full items-center justify-center rounded-full bg-cream-dark text-sm font-bold text-muted"
                >
                  Proceed to checkout
                </button>
                <p className="mt-2.5 rounded-xl bg-danger-soft px-3 py-2 text-center text-xs font-semibold text-danger">
                  {blockedReason}
                </p>
              </>
            ) : (
              <>
                <Link
                  href={checkoutHref}
                  className="mt-5 flex h-12 w-full items-center justify-center gap-2 rounded-full bg-flame text-sm font-bold text-white shadow-[var(--shadow-float)] transition-colors hover:bg-flame-dark"
                >
                  {isLoggedIn ? "Proceed to checkout" : "Log in to checkout"}
                  <ArrowRightIcon size={17} />
                </Link>
                {!isLoggedIn && (
                  <p className="mt-2 text-center text-xs text-muted">
                    New to BiteBoard?{" "}
                    <Link
                      href={`/signup?next=${encodeURIComponent("/checkout")}`}
                      className="font-semibold text-flame hover:underline"
                    >
                      Create an account
                    </Link>{" "}
                    — it takes a few seconds.
                  </p>
                )}
              </>
            )}

            <p className="mt-4 flex items-start justify-center gap-1.5 text-center text-[11px] leading-relaxed text-muted">
              <ShieldCheckIcon size={14} className="mt-0.5 shrink-0 text-basil" />
              No hidden charges. Pay on delivery or use a card at checkout.
            </p>
          </div>

          {unavailableCount > 0 && cart.restaurantAvailable && (
            <p className="mt-3 px-2 text-center text-xs text-muted">
              {unavailableCount} unavailable {unavailableCount === 1 ? "unit" : "units"} will be
              excluded from your total once removed.
            </p>
          )}
        </aside>
      </div>

      <ConfirmDialog
        open={confirmClear}
        title="Clear your cart?"
        description={`This removes all ${cart.count} ${cart.count === 1 ? "item" : "items"} from ${cart.restaurantName || "your cart"}. You can always add them again.`}
        confirmLabel="Clear cart"
        cancelLabel="Keep items"
        danger
        onConfirm={() => {
          cart.clearCart();
          setConfirmClear(false);
          toast("Your cart is now empty.", "info");
        }}
        onCancel={() => setConfirmClear(false)}
      />
    </div>
  );
}
