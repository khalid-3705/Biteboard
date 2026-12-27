import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import {
  ArrowLeftIcon,
  BanknoteIcon,
  CardIcon,
  CheckIcon,
  PencilIcon,
  PhoneIcon,
  ShieldCheckIcon,
  StarIcon,
} from "@/components/Icons";
import { CompleteOrderButton } from "@/components/orders/CompleteOrderButton";
import { OrderStatusBadge } from "@/components/orders/OrderStatusBadge";
import { OrderStatusTimeline } from "@/components/orders/OrderStatusTimeline";
import { Stars } from "@/components/Stars";
import { getSessionUser } from "@/lib/auth";
import { cn, formatDateTime, formatINR, pluralize } from "@/lib/format";
import { getOrderById } from "@/lib/queries";

type PageProps = {
  params: Promise<{ orderId: string }>;
  searchParams: Promise<{ placed?: string | string[] }>;
};

function parseOrderId(raw: string): number | null {
  const id = Number(raw);
  return Number.isInteger(id) && id > 0 ? id : null;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { orderId } = await params;
  const id = parseOrderId(orderId);
  const order = id ? await getOrderById(id) : null;
  return {
    title: order ? `Order ${order.orderCode}` : "Order not found",
    robots: { index: false },
  };
}

export default async function OrderDetailPage({ params, searchParams }: PageProps) {
  const { orderId: rawOrderId } = await params;
  const user = await getSessionUser();
  if (!user) {
    redirect(`/login?next=${encodeURIComponent(`/orders/${rawOrderId}`)}`);
  }

  const orderId = parseOrderId(rawOrderId);
  if (!orderId) notFound();

  const [order, sp] = await Promise.all([getOrderById(orderId), searchParams]);
  if (!order || (order.userId !== user.userId && user.role !== "admin")) notFound();

  const placedParam = Array.isArray(sp.placed) ? sp.placed[0] : sp.placed;
  const justPlaced = placedParam === "1";

  const activeStatus =
    order.status === "placed" || order.status === "preparing" || order.status === "out_for_delivery";
  const hasReview = order.reviewId !== null && order.reviewStatus === "approved";
  const reviewRemoved = order.reviewStatus === "removed";

  const itemCount = order.items.reduce((sum, i) => sum + i.quantity, 0);

  const paymentStatusLabel =
    order.paymentStatus === "paid"
      ? order.paymentMethod === "cod"
        ? "Paid on delivery"
        : "Paid by card"
      : order.paymentStatus === "failed"
        ? "Payment failed"
        : "Pay on delivery";

  return (
    <div className="container-page py-8 sm:py-10">
      <Link
        href="/orders"
        className="inline-flex items-center gap-2 text-sm font-semibold text-ink-soft transition-colors hover:text-flame"
      >
        <ArrowLeftIcon size={16} />
        All orders
      </Link>

      {justPlaced && (
        <div
          role="status"
          className="animate-pop mt-5 flex items-start gap-3 rounded-2xl border border-basil/25 bg-basil-soft px-4 py-4 text-sm text-basil sm:items-center"
        >
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-basil text-white">
            <CheckIcon size={17} />
          </span>
          <p className="leading-relaxed">
            <strong className="font-bold">Order placed successfully!</strong> {order.orderCode} is
            confirmed and has been sent to {order.restaurantName}.{" "}
            {order.paymentMethod === "cod"
              ? `Keep ${formatINR(order.totalAmount)} ready to pay on delivery.`
              : "Your payment was received."}
          </p>
        </div>
      )}

      {/* Header */}
      <div className="mt-5 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="eyebrow">Order details</p>
          <h1 className="mt-2 font-display text-4xl font-black tracking-tight text-ink sm:text-5xl">
            {order.orderCode}
          </h1>
          <p className="mt-2 text-sm text-ink-soft">
            From{" "}
            <Link
              href={`/restaurants/${order.restaurantSlug}`}
              className="font-bold text-ink underline decoration-line-dark decoration-2 underline-offset-4 transition-colors hover:text-flame hover:decoration-flame"
            >
              {order.restaurantName}
            </Link>{" "}
            · {order.restaurantArea} · Placed {formatDateTime(order.createdAt)}
          </p>
        </div>
        <OrderStatusBadge status={order.status} />
      </div>

      <div className="mt-8 grid items-start gap-6 lg:grid-cols-12">
        {/* Left column */}
        <div className="space-y-6 lg:col-span-8">
          {/* Status + next step */}
          <section className="card p-5 sm:p-6" aria-labelledby="status-heading">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 id="status-heading" className="font-display text-2xl font-black tracking-tight text-ink">
                {order.status === "completed" ? "Delivered" : order.status === "cancelled" ? "Order cancelled" : "Order status"}
              </h2>
              {order.status !== "cancelled" && order.status !== "completed" && (
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted">
                  <span className="relative flex h-2 w-2">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-flame opacity-60" />
                    <span className="relative inline-flex h-2 w-2 rounded-full bg-flame" />
                  </span>
                  Updating in real time
                </span>
              )}
            </div>

            <div className="mt-6">
              <OrderStatusTimeline
                status={order.status}
                createdAt={order.createdAt}
                completedAt={order.completedAt}
              />
            </div>

            {activeStatus && (
              <div className="mt-7 flex flex-col gap-4 rounded-2xl border border-dashed border-line-dark bg-cream/70 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
                <div>
                  <p className="text-sm font-bold text-ink">Already received your food?</p>
                  <p className="mt-1 max-w-md text-xs leading-relaxed text-ink-soft">
                    This demo has no rider app, so confirm receipt here to mark the order as
                    delivered — that&apos;s what unlocks writing a review.
                  </p>
                </div>
                <CompleteOrderButton orderId={order.orderId} orderCode={order.orderCode} />
              </div>
            )}

            {order.status === "completed" && (
              <div className="mt-7 border-t border-dashed border-line pt-5">
                {hasReview ? (
                  <div className="flex flex-col gap-4 rounded-2xl bg-basil-soft/70 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
                    <div>
                      <p className="flex flex-wrap items-center gap-2 font-display text-lg font-bold tracking-tight text-ink">
                        <CheckIcon size={18} className="text-basil" />
                        You reviewed this order
                        <span className="inline-flex items-center gap-1.5">
                          <Stars value={order.reviewRating ?? 0} size={14} />
                          <span className="text-sm font-bold">{order.reviewRating}/5</span>
                        </span>
                      </p>
                      <p className="mt-1 text-sm text-ink-soft">
                        Thanks for sharing — your review is live on {order.restaurantName}&apos;s
                        page.
                      </p>
                    </div>
                    <div className="flex shrink-0 flex-wrap gap-2">
                      <Link
                        href={`/orders/${order.orderId}/review?from=account`}
                        className="inline-flex h-10 items-center gap-1.5 rounded-full border border-line bg-white px-4 text-xs font-semibold text-ink-soft transition-colors hover:border-flame hover:text-flame"
                      >
                        <PencilIcon size={14} />
                        Edit review
                      </Link>
                      <Link
                        href={`/restaurants/${order.restaurantSlug}#reviews`}
                        className="inline-flex h-10 items-center rounded-full bg-ink px-4 text-xs font-bold text-white transition-colors hover:bg-flame"
                      >
                        View on restaurant page
                      </Link>
                    </div>
                  </div>
                ) : reviewRemoved ? (
                  <div className="rounded-2xl border border-line bg-cream/70 px-4 py-4 text-sm text-ink-soft sm:px-5">
                    <p className="font-bold text-ink">
                      Your review for this order was removed by moderation.
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-muted">
                      Removed reviews are hidden from the restaurant page and can&apos;t be edited or
                      resubmitted. If you believe this was a mistake, please contact support.
                    </p>
                  </div>
                ) : (
                  <div className="flex flex-col gap-4 rounded-2xl bg-gradient-to-r from-flame-soft to-white p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
                    <div className="flex items-start gap-3">
                      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-flame text-white shadow-[var(--shadow-float)]">
                        <StarIcon size={20} />
                      </span>
                      <div>
                        <p className="font-display text-xl font-bold tracking-tight text-ink">
                          How was your order?
                        </p>
                        <p className="mt-0.5 text-sm leading-relaxed text-ink-soft">
                          Rate {order.restaurantName} from 1 to 5 stars, say what stood out and add
                          up to 3 photos.
                        </p>
                      </div>
                    </div>
                    <Link
                      href={`/orders/${order.orderId}/review`}
                      className="inline-flex h-12 shrink-0 items-center justify-center gap-2 rounded-full bg-flame px-6 text-sm font-bold text-white shadow-[var(--shadow-float)] transition-colors hover:bg-flame-dark"
                    >
                      <PencilIcon size={16} />
                      Write a review
                    </Link>
                  </div>
                )}
              </div>
            )}
          </section>

          {/* Items + bill */}
          <section className="card overflow-hidden" aria-labelledby="items-heading">
            <div className="flex items-center justify-between gap-3 px-5 py-5 sm:px-6">
              <h2 id="items-heading" className="font-display text-2xl font-black tracking-tight text-ink">
                Items in this order
              </h2>
              <span className="text-xs font-semibold text-muted">
                {itemCount} {pluralize(itemCount, "item")}
              </span>
            </div>

            <ul className="divide-y divide-line border-t border-line px-5 sm:px-6">
              {order.items.map((item, index) => (
                <li key={`${item.itemName}-${index}`} className="flex items-center gap-3 py-3.5">
                  <span
                    className={cn(
                      "flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-[11px] font-extrabold",
                      item.isVeg ? "bg-basil-soft text-basil" : "bg-danger-soft text-danger"
                    )}
                    title={item.isVeg ? "Vegetarian" : "Non-vegetarian"}
                  >
                    {item.isVeg ? "V" : "N"}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-ink">{item.itemName}</p>
                    <p className="text-xs text-muted">
                      {item.quantity} × {formatINR(item.unitPrice)}
                    </p>
                  </div>
                  <p className="shrink-0 text-sm font-bold tabular-nums text-ink">
                    {formatINR(item.lineTotal)}
                  </p>
                </li>
              ))}
            </ul>

            <dl className="space-y-2.5 border-t border-dashed border-line bg-cream/50 px-5 py-5 text-sm sm:px-6">
              <div className="flex items-center justify-between gap-4">
                <dt className="text-ink-soft">Item total</dt>
                <dd className="font-semibold tabular-nums text-ink">{formatINR(order.subtotal)}</dd>
              </div>
              <div className="flex items-center justify-between gap-4">
                <dt className="text-ink-soft">Delivery fee</dt>
                <dd className="font-semibold tabular-nums text-ink">
                  {order.deliveryFee === 0 ? (
                    <span className="font-bold text-basil">FREE</span>
                  ) : (
                    formatINR(order.deliveryFee)
                  )}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-4">
                <dt className="text-ink-soft">
                  GST <span className="text-xs text-muted">(5%)</span>
                </dt>
                <dd className="font-semibold tabular-nums text-ink">{formatINR(order.tax)}</dd>
              </div>
              <div className="flex items-center justify-between gap-4 border-t border-dashed border-line pt-3">
                <dt className="font-display text-lg font-black text-ink">Total</dt>
                <dd className="font-display text-2xl font-black tabular-nums text-ink">
                  {formatINR(order.totalAmount)}
                </dd>
              </div>
            </dl>
          </section>
        </div>

        {/* Right column */}
        <aside className="space-y-5 lg:sticky lg:top-24 lg:col-span-4">
          <section className="card p-5 sm:p-6" aria-labelledby="delivery-heading">
            <p className="eyebrow">Delivery</p>
            <h2 id="delivery-heading" className="mt-1.5 font-display text-2xl font-black tracking-tight text-ink">
              {order.status === "completed" ? "Delivered to" : "Delivering to"}
            </h2>
            <div className="mt-4 space-y-2.5 text-sm">
              <p className="font-bold text-ink">{order.deliveryName}</p>
              <p className="leading-relaxed text-ink-soft">{order.deliveryAddress}</p>
              <p className="flex items-center gap-2 text-ink-soft">
                <PhoneIcon size={15} className="text-muted" />
                +91 {order.deliveryPhone}
              </p>
              {order.deliveryNotes && (
                <p className="rounded-xl bg-cream px-3 py-2.5 text-xs leading-relaxed text-ink-soft">
                  <span className="font-bold text-ink">Note for the rider:</span>{" "}
                  {order.deliveryNotes}
                </p>
              )}
            </div>
          </section>

          <section className="card p-5 sm:p-6" aria-labelledby="payment-heading">
            <p className="eyebrow">Payment</p>
            <h2 id="payment-heading" className="mt-1.5 font-display text-2xl font-black tracking-tight text-ink">
              Payment summary
            </h2>
            <dl className="mt-4 space-y-3 text-sm">
              <div className="flex items-center justify-between gap-3">
                <dt className="text-ink-soft">Method</dt>
                <dd className="flex items-center gap-1.5 font-semibold text-ink">
                  {order.paymentMethod === "cod" ? (
                    <BanknoteIcon size={16} className="text-muted" />
                  ) : (
                    <CardIcon size={16} className="text-muted" />
                  )}
                  {order.paymentMethod === "cod" ? "Pay on Delivery" : "Card (demo)"}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-ink-soft">Status</dt>
                <dd>
                  <span
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold",
                      order.paymentStatus === "paid" && "bg-basil-soft text-basil",
                      order.paymentStatus === "pending" && "bg-[#fff4d6] text-[#8a5600]",
                      order.paymentStatus === "failed" && "bg-danger-soft text-danger"
                    )}
                  >
                    <span
                      aria-hidden
                      className={cn(
                        "h-1.5 w-1.5 rounded-full",
                        order.paymentStatus === "paid" && "bg-basil",
                        order.paymentStatus === "pending" && "bg-gold",
                        order.paymentStatus === "failed" && "bg-danger"
                      )}
                    />
                    {paymentStatusLabel}
                  </span>
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3 border-t border-dashed border-line pt-3">
                <dt className="text-ink-soft">
                  {order.paymentStatus === "paid" ? "Amount paid" : "Amount due"}
                </dt>
                <dd className="font-display text-xl font-black tabular-nums text-ink">
                  {formatINR(order.totalAmount)}
                </dd>
              </div>
            </dl>
          </section>

          {order.status !== "completed" && order.status !== "cancelled" && (
            <div className="rounded-3xl border border-dashed border-line-dark bg-white/70 p-5 text-sm leading-relaxed text-ink-soft">
              <p className="flex items-center gap-2 font-bold text-ink">
                <ShieldCheckIcon size={17} className="text-basil" />
                Reviews unlock after delivery
              </p>
              <p className="mt-2 text-xs leading-relaxed">
                Once this order is delivered you can rate {order.restaurantName} from 1 to 5
                stars, write a review and add up to 3 photos. Each delivered order can be reviewed
                once.
              </p>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
