import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRightIcon, BagIcon, PencilIcon, ReceiptIcon, StarIcon } from "@/components/Icons";
import { OrderStatusBadge } from "@/components/orders/OrderStatusBadge";
import { getSessionUser } from "@/lib/auth";
import { cn, formatDateTime, formatINR, pluralize } from "@/lib/format";
import { getOrdersForUser } from "@/lib/queries";
import type { OrderStatus } from "@/lib/types";

export const metadata: Metadata = {
  title: "My orders",
  description: "Track your BiteBoard orders and review the ones you've received.",
};

type Tab = "all" | "active" | "delivered" | "cancelled";

const TABS: Array<{ key: Tab; label: string }> = [
  { key: "all", label: "All orders" },
  { key: "active", label: "In progress" },
  { key: "delivered", label: "Delivered" },
  { key: "cancelled", label: "Cancelled" },
];

const ACTIVE_STATUSES: OrderStatus[] = ["placed", "preparing", "out_for_delivery"];

function matchesTab(status: OrderStatus, tab: Tab): boolean {
  if (tab === "all") return true;
  if (tab === "active") return ACTIVE_STATUSES.includes(status);
  if (tab === "delivered") return status === "completed";
  return status === "cancelled";
}

export default async function OrdersPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string | string[] }>;
}) {
  const user = await getSessionUser();
  if (!user) redirect(`/login?next=${encodeURIComponent("/orders")}`);

  const [orders, sp] = await Promise.all([getOrdersForUser(user.userId), searchParams]);
  const rawTab = Array.isArray(sp.status) ? sp.status[0] : sp.status;
  const tab: Tab = TABS.some((t) => t.key === rawTab) ? (rawTab as Tab) : "all";

  const counts: Record<Tab, number> = {
    all: orders.length,
    active: orders.filter((o) => matchesTab(o.status, "active")).length,
    delivered: orders.filter((o) => matchesTab(o.status, "delivered")).length,
    cancelled: orders.filter((o) => matchesTab(o.status, "cancelled")).length,
  };
  const filtered = orders.filter((o) => matchesTab(o.status, tab));
  const pendingReview = orders.filter(
    (o) => o.status === "completed" && o.reviewId === null && o.reviewStatus !== "removed"
  );

  return (
    <div className="container-page py-8 sm:py-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow">Your orders</p>
          <h1 className="mt-2 font-display text-4xl font-black tracking-tight text-ink sm:text-5xl">
            Order history
          </h1>
          <p className="mt-2 text-sm text-ink-soft">
            Track live orders, revisit past meals and share a review once your food arrives.
          </p>
        </div>
        <Link
          href="/#discover"
          className="inline-flex h-11 items-center gap-2 rounded-full bg-flame px-5 text-sm font-bold text-white transition-colors hover:bg-flame-dark"
        >
          Order something new
          <ArrowRightIcon size={16} />
        </Link>
      </div>

      {/* Pending review nudge */}
      {pendingReview.length > 0 && (
        <div className="mt-7 flex flex-col gap-4 rounded-3xl border border-flame/25 bg-gradient-to-r from-flame-soft via-white to-white p-5 shadow-[var(--shadow-card)] sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-flame text-white">
              <StarIcon size={20} />
            </span>
            <div>
              <p className="font-display text-xl font-bold tracking-tight text-ink">
                {pendingReview.length} delivered{" "}
                {pluralize(pendingReview.length, "order")} waiting for your review
              </p>
              <p className="mt-0.5 text-sm text-ink-soft">
                Your review updates the restaurant&apos;s rating instantly and helps the next
                diner.
              </p>
            </div>
          </div>
          <div className="flex shrink-0 flex-wrap gap-2">
            {pendingReview.slice(0, 2).map((o) => (
              <Link
                key={o.orderId}
                href={`/orders/${o.orderId}/review`}
                className="inline-flex h-11 items-center gap-2 rounded-full bg-flame px-5 text-sm font-bold text-white transition-colors hover:bg-flame-dark"
              >
                <PencilIcon size={15} />
                Review {o.orderCode}
              </Link>
            ))}
            {pendingReview.length > 2 && (
              <Link
                href="/account"
                className="inline-flex h-11 items-center rounded-full border border-line bg-white px-5 text-sm font-semibold text-ink-soft transition-colors hover:border-flame hover:text-flame"
              >
                +{pendingReview.length - 2} more
              </Link>
            )}
          </div>
        </div>
      )}

      {/* Tabs */}
      <div className="no-scrollbar -mx-4 mt-7 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0">
        {TABS.map((t) => {
          const active = tab === t.key;
          return (
            <Link
              key={t.key}
              href={t.key === "all" ? "/orders" : `/orders?status=${t.key}`}
              aria-current={active ? "page" : undefined}
              className={cn(
                "inline-flex shrink-0 items-center gap-1.5 rounded-full border px-4 py-2 text-sm font-semibold transition-colors",
                active
                  ? "border-ink bg-ink text-white"
                  : "border-line bg-white text-ink-soft hover:border-flame hover:text-flame"
              )}
            >
              {t.label}
              <span
                className={cn(
                  "rounded-full px-1.5 py-0.5 text-[11px] font-bold tabular-nums",
                  active ? "bg-white/20 text-white" : "bg-cream text-muted"
                )}
              >
                {counts[t.key]}
              </span>
            </Link>
          );
        })}
      </div>

      {/* List */}
      {orders.length === 0 ? (
        <div className="card mt-6 flex flex-col items-center px-6 py-16 text-center">
          <span className="flex h-20 w-20 items-center justify-center rounded-full bg-flame-soft text-flame">
            <ReceiptIcon size={34} />
          </span>
          <h2 className="mt-5 font-display text-3xl font-black tracking-tight text-ink">
            No orders yet
          </h2>
          <p className="mt-2 max-w-sm text-sm leading-relaxed text-ink-soft">
            When you place your first order, it will show up here with live status updates — and
            you&apos;ll be able to review it once it&apos;s delivered.
          </p>
          <Link
            href="/#discover"
            className="mt-6 inline-flex h-12 items-center gap-2 rounded-full bg-flame px-6 text-sm font-bold text-white transition-colors hover:bg-flame-dark"
          >
            <BagIcon size={17} />
            Discover restaurants
          </Link>
        </div>
      ) : filtered.length === 0 ? (
        <div className="card mt-6 flex flex-col items-center px-6 py-14 text-center">
          <h2 className="font-display text-2xl font-black tracking-tight text-ink">
            No {TABS.find((t) => t.key === tab)?.label.toLowerCase()} right now
          </h2>
          <p className="mt-2 text-sm text-ink-soft">
            Try another tab to see the rest of your order history.
          </p>
          <Link
            href="/orders"
            className="mt-5 inline-flex h-11 items-center rounded-full bg-ink px-5 text-sm font-semibold text-white transition-colors hover:bg-flame"
          >
            Show all orders
          </Link>
        </div>
      ) : (
        <ul className="mt-6 space-y-4">
          {filtered.map((order) => {
            const itemCount = order.items.reduce((sum, i) => sum + i.quantity, 0);
            const itemSummary = order.items
              .map((i) => `${i.quantity}× ${i.itemName}`)
              .join(" · ");
            const canReview =
              order.status === "completed" && order.reviewId === null && order.reviewStatus !== "removed";
            const hasReview = order.reviewId !== null && order.reviewStatus === "approved";
            return (
              <li key={order.orderId}>
                <article className="card flex flex-col gap-4 p-4 transition-shadow hover:shadow-[var(--shadow-pop)] sm:flex-row sm:items-center sm:gap-5 sm:p-5">
                  <Link
                    href={`/restaurants/${order.restaurantSlug}`}
                    className="relative h-24 w-full shrink-0 overflow-hidden rounded-2xl bg-cream-dark sm:h-24 sm:w-28"
                    aria-label={`View ${order.restaurantName}`}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={order.restaurantImage}
                      alt=""
                      loading="lazy"
                      className="h-full w-full object-cover transition-transform duration-300 hover:scale-105"
                    />
                  </Link>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="font-display text-xl font-black tracking-tight text-ink">
                        <Link
                          href={`/restaurants/${order.restaurantSlug}`}
                          className="transition-colors hover:text-flame"
                        >
                          {order.restaurantName}
                        </Link>
                      </h2>
                      <OrderStatusBadge status={order.status} size="sm" />
                      {hasReview && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-gold/15 px-2 py-1 text-[11px] font-bold text-[#8a5600]">
                          <StarIcon size={11} className="text-gold" />
                          Reviewed · {order.reviewRating}/5
                        </span>
                      )}
                      {order.reviewStatus === "removed" && (
                        <span className="rounded-full bg-cream px-2 py-1 text-[11px] font-bold text-muted">
                          Review removed
                        </span>
                      )}
                    </div>

                    <p className="mt-1 text-xs text-muted">
                      <span className="font-semibold text-ink-soft">{order.orderCode}</span> ·{" "}
                      {formatDateTime(order.createdAt)} · {itemCount}{" "}
                      {pluralize(itemCount, "item")}
                    </p>
                    <p className="mt-1.5 line-clamp-1 text-sm text-ink-soft">{itemSummary}</p>
                  </div>

                  <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-dashed border-line pt-3 sm:flex-col sm:items-end sm:border-0 sm:pt-0">
                    <p className="font-display text-xl font-black tabular-nums text-ink">
                      {formatINR(order.totalAmount)}
                    </p>
                    <div className="flex flex-wrap items-center gap-2">
                      {canReview && (
                        <Link
                          href={`/orders/${order.orderId}/review`}
                          className="inline-flex h-10 items-center gap-1.5 rounded-full bg-flame px-4 text-xs font-bold text-white transition-colors hover:bg-flame-dark"
                        >
                          <PencilIcon size={14} />
                          Write a review
                        </Link>
                      )}
                      {hasReview && (
                        <Link
                          href={`/orders/${order.orderId}/review?from=account`}
                          className="inline-flex h-10 items-center gap-1.5 rounded-full border border-line bg-white px-4 text-xs font-semibold text-ink-soft transition-colors hover:border-flame hover:text-flame"
                        >
                          <PencilIcon size={14} />
                          Edit review
                        </Link>
                      )}
                      <Link
                        href={`/orders/${order.orderId}`}
                        className="inline-flex h-10 items-center gap-1.5 rounded-full border border-line bg-white px-4 text-xs font-bold text-ink transition-colors hover:border-ink hover:bg-ink hover:text-white"
                      >
                        View order
                        <ArrowRightIcon size={14} />
                      </Link>
                    </div>
                  </div>
                </article>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
