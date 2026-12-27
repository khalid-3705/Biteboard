"use client";

import { useEffect, useMemo, useState } from "react";
import { trackEvent } from "@/lib/analytics";
import { cn, formatINR } from "@/lib/format";
import type { MenuItem } from "@/lib/types";
import { useCart } from "../CartProvider";
import { MinusIcon, PlusIcon, StarIcon, VegMark, XIcon } from "../Icons";
import { useToast } from "../ToastProvider";
import { ConfirmDialog } from "../ui/ConfirmDialog";

type MenuRestaurant = {
  restaurantId: number;
  name: string;
  slug: string;
  deliveryFee: number;
  isAvailable: boolean;
};

function categoryAnchor(index: number): string {
  return `menu-cat-${index}`;
}

export function RestaurantMenu({
  restaurant,
  items,
}: {
  restaurant: MenuRestaurant;
  items: MenuItem[];
}) {
  const cart = useCart();
  const { toast } = useToast();

  const [selected, setSelected] = useState<MenuItem | null>(null);
  const [modalQty, setModalQty] = useState(1);
  const [pendingReplace, setPendingReplace] = useState<{ item: MenuItem; quantity: number } | null>(
    null
  );

  const groups = useMemo(() => {
    const map = new Map<string, MenuItem[]>();
    for (const item of items) {
      const list = map.get(item.category) ?? [];
      list.push(item);
      map.set(item.category, list);
    }
    return Array.from(map, ([category, list]) => ({ category, list }));
  }, [items]);

  // Lock page scroll + close on Escape while the item sheet is open.
  useEffect(() => {
    if (!selected) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setSelected(null);
    };
    document.addEventListener("keydown", onKeyDown);
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previous;
    };
  }, [selected]);

  const cartQty = (itemId: number): number =>
    cart.items.find((line) => line.itemId === itemId)?.quantity ?? 0;

  function openItem(item: MenuItem) {
    setSelected(item);
    setModalQty(1);
    trackEvent("menu_item_viewed", {
      itemId: item.itemId,
      itemName: item.itemName,
      restaurantId: restaurant.restaurantId,
    });
  }

  function performAdd(item: MenuItem, quantity: number) {
    cart.addItem({
      item: {
        itemId: item.itemId,
        itemName: item.itemName,
        price: item.price,
        isVeg: item.isVeg,
        imageUrl: item.imageUrl,
      },
      restaurant: {
        restaurantId: restaurant.restaurantId,
        name: restaurant.name,
        slug: restaurant.slug,
        deliveryFee: restaurant.deliveryFee,
      },
      quantity,
    });
    toast(
      `Added ${quantity > 1 ? `${quantity} × ` : ""}${item.itemName} to your cart.`,
      "success"
    );
    trackEvent("add_to_cart", {
      itemId: item.itemId,
      itemName: item.itemName,
      restaurantId: restaurant.restaurantId,
      quantity,
      price: item.price,
    });
  }

  function requestAdd(item: MenuItem, quantity: number) {
    if (!restaurant.isAvailable || item.availability !== "available") return;
    if (cart.restaurantId !== null && cart.restaurantId !== restaurant.restaurantId) {
      setPendingReplace({ item, quantity });
      setSelected(null);
      return;
    }
    performAdd(item, quantity);
  }

  function confirmReplace() {
    if (!pendingReplace) return;
    const { item, quantity } = pendingReplace;
    // addItem automatically starts a fresh cart when the restaurant differs.
    performAdd(item, quantity);
    setSelected(null);
    setPendingReplace(null);
  }

  function scrollToCategory(index: number) {
    document.getElementById(categoryAnchor(index))?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
  }

  const itemCount = items.length;

  return (
    <div>
      {/* Category quick nav */}
      <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">
        {groups.map((group, index) => (
          <button
            key={group.category}
            type="button"
            onClick={() => scrollToCategory(index)}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-line bg-white px-4 py-2 text-[13px] font-semibold text-ink-soft transition-colors hover:border-flame hover:text-flame"
          >
            {group.category}
            <span className="text-xs text-muted">{group.list.length}</span>
          </button>
        ))}
      </div>

      {itemCount === 0 && (
        <p className="mt-6 rounded-2xl border border-dashed border-line bg-white px-5 py-10 text-center text-sm text-muted">
          This restaurant hasn&apos;t published its menu yet. Check back soon.
        </p>
      )}

      {/* Menu sections */}
      <div className="mt-2 divide-y divide-line">
        {groups.map((group, index) => (
          <section
            key={group.category}
            id={categoryAnchor(index)}
            className="scroll-mt-28 pb-4 pt-7 first:pt-5"
          >
            <div className="flex items-baseline gap-2.5">
              <h3 className="font-display text-[22px] font-black tracking-tight text-ink">
                {group.category}
              </h3>
              <span className="text-xs font-semibold text-muted">
                {group.list.length} {group.list.length === 1 ? "item" : "items"}
              </span>
            </div>

            <div className="mt-2">
              {group.list.map((item) => {
                const qty = cartQty(item.itemId);
                const soldOut = item.availability !== "available";
                const closed = !restaurant.isAvailable;
                const disabled = soldOut || closed;
                return (
                  <article
                    key={item.itemId}
                    className="flex gap-4 border-b border-dashed border-line py-5 last:border-0 sm:gap-6"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <VegMark isVeg={item.isVeg} size={15} />
                        {item.isBestseller && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-gold/15 px-2 py-0.5 text-[11px] font-bold text-[#8a5600]">
                            <StarIcon size={11} className="text-gold" />
                            Bestseller
                          </span>
                        )}
                        {soldOut && (
                          <span className="rounded-full bg-danger-soft px-2 py-0.5 text-[11px] font-bold text-danger">
                            Sold out
                          </span>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => openItem(item)}
                        className="mt-1.5 block text-left font-display text-[19px] font-bold leading-snug tracking-tight text-ink transition-colors hover:text-flame"
                      >
                        {item.itemName}
                      </button>
                      <p className="mt-1 text-sm font-bold text-ink">{formatINR(item.price)}</p>
                      <p className="mt-1.5 line-clamp-2 max-w-md text-[13px] leading-relaxed text-muted">
                        {item.description}
                      </p>
                    </div>

                    <div className="relative w-[104px] shrink-0 sm:w-[136px]">
                      <button
                        type="button"
                        onClick={() => openItem(item)}
                        aria-label={`View details for ${item.itemName}`}
                        className="block h-[104px] w-full overflow-hidden rounded-2xl bg-cream-dark sm:h-[132px]"
                      >
                        {item.imageUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={item.imageUrl}
                            alt={item.itemName}
                            loading="lazy"
                            className={cn(
                              "h-full w-full object-cover transition-transform duration-300 hover:scale-105",
                              soldOut && "opacity-50 grayscale"
                            )}
                          />
                        ) : (
                          <span className="flex h-full w-full items-center justify-center text-xs text-muted">
                            No photo
                          </span>
                        )}
                      </button>

                      <div className="relative z-10 mx-auto -mt-4 w-[88%]">
                        {disabled ? (
                          <span className="flex h-9 w-full items-center justify-center rounded-xl border border-line bg-cream text-xs font-bold text-muted shadow-sm">
                            {closed ? "Closed" : "Sold out"}
                          </span>
                        ) : qty > 0 ? (
                          <div className="flex h-9 w-full items-center justify-between rounded-xl bg-flame px-1 text-white shadow-[var(--shadow-float)]">
                            <button
                              type="button"
                              onClick={() => cart.setQuantity(item.itemId, qty - 1)}
                              aria-label={`Remove one ${item.itemName} from cart`}
                              className="flex h-7 w-7 items-center justify-center rounded-lg transition-colors hover:bg-white/20"
                            >
                              <MinusIcon size={15} />
                            </button>
                            <span className="text-sm font-extrabold tabular-nums" aria-live="polite">
                              {qty}
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                if (qty >= 20) return;
                                cart.setQuantity(item.itemId, qty + 1);
                                trackEvent("add_to_cart", {
                                  itemId: item.itemId,
                                  itemName: item.itemName,
                                  restaurantId: restaurant.restaurantId,
                                  quantity: 1,
                                  price: item.price,
                                });
                              }}
                              disabled={qty >= 20}
                              aria-label={`Add one more ${item.itemName} to cart`}
                              className="flex h-7 w-7 items-center justify-center rounded-lg transition-colors hover:bg-white/20 disabled:opacity-50"
                            >
                              <PlusIcon size={15} />
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => requestAdd(item, 1)}
                            className="h-9 w-full rounded-xl border border-flame bg-white text-sm font-extrabold text-flame shadow-md transition-colors hover:bg-flame hover:text-white"
                          >
                            ADD
                          </button>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        ))}
      </div>

      {/* Item detail sheet */}
      {selected && (
        <div
          className="animate-fade-in fixed inset-0 z-[110] flex items-end justify-center bg-ink/60 backdrop-blur-sm sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label={selected.itemName}
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setSelected(null);
          }}
        >
          <div className="animate-slide-up relative max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-t-[2rem] bg-white shadow-[var(--shadow-pop)] sm:animate-pop sm:rounded-[2rem]">
            <button
              type="button"
              onClick={() => setSelected(null)}
              aria-label="Close item details"
              className="absolute right-4 top-4 z-10 flex h-9 w-9 items-center justify-center rounded-full bg-white/95 text-ink shadow-md transition-colors hover:bg-white"
            >
              <XIcon size={18} />
            </button>

            <div className="relative aspect-[16/9] w-full overflow-hidden bg-cream-dark">
              {selected.imageUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={selected.imageUrl}
                  alt={selected.itemName}
                  className="h-full w-full object-cover"
                />
              ) : null}
              <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-black/35 to-transparent" />
            </div>

            <div className="p-6">
              <div className="flex flex-wrap items-center gap-2">
                <VegMark isVeg={selected.isVeg} size={16} />
                <span className="rounded-full bg-cream px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-ink-soft">
                  {selected.category}
                </span>
                {selected.isBestseller && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-gold/15 px-2.5 py-1 text-[11px] font-bold text-[#8a5600]">
                    <StarIcon size={11} className="text-gold" /> Bestseller
                  </span>
                )}
                {selected.availability !== "available" && (
                  <span className="rounded-full bg-danger-soft px-2.5 py-1 text-[11px] font-bold text-danger">
                    Currently unavailable
                  </span>
                )}
              </div>

              <h3 className="mt-3 font-display text-[26px] font-black leading-tight tracking-tight text-ink">
                {selected.itemName}
              </h3>
              <p className="mt-2 text-[15px] leading-relaxed text-ink-soft">{selected.description}</p>

              <div className="mt-6 flex flex-col gap-4 border-t border-dashed border-line pt-5 sm:flex-row sm:items-center sm:justify-between">
                <p className="font-display text-2xl font-black text-ink">
                  {formatINR(selected.price * modalQty)}
                  {modalQty > 1 && (
                    <span className="ml-2 text-sm font-semibold text-muted">
                      ({modalQty} × {formatINR(selected.price)})
                    </span>
                  )}
                </p>

                {!restaurant.isAvailable || selected.availability !== "available" ? (
                  <span className="inline-flex h-12 items-center justify-center rounded-full border border-line bg-cream px-6 text-sm font-bold text-muted">
                    {!restaurant.isAvailable ? "Restaurant is closed" : "Sold out right now"}
                  </span>
                ) : (
                  <div className="flex items-center gap-3">
                    <div className="flex h-12 items-center gap-1 rounded-full border border-line px-1.5">
                      <button
                        type="button"
                        onClick={() => setModalQty((q) => Math.max(1, q - 1))}
                        disabled={modalQty <= 1}
                        aria-label="Decrease quantity"
                        className="flex h-9 w-9 items-center justify-center rounded-full text-ink transition-colors hover:bg-cream disabled:opacity-40"
                      >
                        <MinusIcon size={16} />
                      </button>
                      <span className="w-7 text-center text-sm font-extrabold tabular-nums">
                        {modalQty}
                      </span>
                      <button
                        type="button"
                        onClick={() => setModalQty((q) => Math.min(20, q + 1))}
                        disabled={modalQty >= 20}
                        aria-label="Increase quantity"
                        className="flex h-9 w-9 items-center justify-center rounded-full text-ink transition-colors hover:bg-cream disabled:opacity-40"
                      >
                        <PlusIcon size={16} />
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => requestAdd(selected, modalQty)}
                      className="inline-flex h-12 items-center rounded-full bg-flame px-6 text-sm font-bold text-white transition-colors hover:bg-flame-dark"
                    >
                      Add {modalQty > 1 ? `${modalQty} ` : ""}to cart
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Cross-restaurant cart replacement dialog */}
      <ConfirmDialog
        open={pendingReplace !== null}
        title="Start a new cart?"
        description={
          pendingReplace
            ? `Your cart has items from ${cart.restaurantName || "another restaurant"}. Adding ${pendingReplace.item.itemName} from ${restaurant.name} will clear your current cart.`
            : ""
        }
        confirmLabel="Replace cart"
        cancelLabel="Keep current cart"
        danger
        onConfirm={confirmReplace}
        onCancel={() => setPendingReplace(null)}
      />
    </div>
  );
}
