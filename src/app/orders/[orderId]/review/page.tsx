import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import {
  AlertIcon,
  ArrowLeftIcon,
  CheckIcon,
  ClockIcon,
  ShieldCheckIcon,
  StarIcon,
} from "@/components/Icons";
import { CompleteOrderButton } from "@/components/orders/CompleteOrderButton";
import { ReviewForm } from "@/components/reviews/ReviewForm";
import { getSessionUser } from "@/lib/auth";
import { ORDER_STATUS_LABELS } from "@/lib/constants";
import { formatDateTime, formatINR } from "@/lib/format";
import { getOrderById, getReviewByOrderId } from "@/lib/queries";

type PageProps = {
  params: Promise<{ orderId: string }>;
  searchParams: Promise<{ from?: string | string[] }>;
};

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { orderId } = await params;
  const id = Number(orderId);
  const order = Number.isInteger(id) && id > 0 ? await getOrderById(id) : null;
  return {
    title: order ? `Review your order at ${order.restaurantName}` : "Write a review",
    robots: { index: false },
  };
}

export default async function ReviewPage({ params, searchParams }: PageProps) {
  const { orderId: rawOrderId } = await params;
  const sp = await searchParams;
  const fromParam = Array.isArray(sp.from) ? sp.from[0] : sp.from;
  const from = fromParam === "account" || fromParam === "restaurant" ? fromParam : "";

  const user = await getSessionUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(`/orders/${rawOrderId}/review`)}`);

  const orderId = Number(rawOrderId);
  if (!Number.isInteger(orderId) || orderId <= 0) notFound();

  const order = await getOrderById(orderId);
  if (!order || order.userId !== user.userId) notFound();

  const existing = order.reviewId ? await getReviewByOrderId(orderId) : null;
  const isEdit = existing !== null && existing.status === "approved";
  const reviewRemoved = existing !== null && existing.status === "removed";
  const canReview = order.status === "completed" && !reviewRemoved;

  const orderHref = `/orders/${order.orderId}`;
  const accountHref = "/account";
  const backHref = from === "account" ? accountHref : orderHref;
  const backLabel = from === "account" ? "Back to my account" : "Back to order";
  const loginHref = `/login?next=${encodeURIComponent(`/orders/${order.orderId}/review`)}`;

  const restaurantHref = `/restaurants/${order.restaurantSlug}#reviews`;
  const redirectTo = isEdit
    ? from === "restaurant"
      ? restaurantHref
      : "/account?updated=1"
    : restaurantHref;
  const cancelHref = from === "account" ? accountHref : orderHref;

  const deliveredAt = order.completedAt ?? order.createdAt;
  const activeStatus =
    order.status === "placed" || order.status === "preparing" || order.status === "out_for_delivery";

  return (
    <div className="container-page py-8 sm:py-10">
      <Link
        href={backHref}
        className="inline-flex items-center gap-2 text-sm font-semibold text-ink-soft transition-colors hover:text-flame"
      >
        <ArrowLeftIcon size={16} />
        {backLabel}
      </Link>

      <div className="mt-4 max-w-2xl">
        <p className="eyebrow">{isEdit ? "Edit review" : "Write a review"}</p>
        <h1 className="mt-2 font-display text-4xl font-black leading-[1.08] tracking-tight text-ink sm:text-5xl">
          {isEdit ? "Update your review" : `How was ${order.restaurantName}?`}
        </h1>
        <p className="mt-3 text-[15px] leading-relaxed text-ink-soft">
          {isEdit
            ? "Change your star rating, rewrite your review or swap photos. Your review and the restaurant's rating update the moment you save."
            : "You're reviewing a verified order — your rating and words help the next hungry person decide what to order."}
        </p>
      </div>

      {!canReview ? (
        <div className="card mt-7 max-w-2xl p-6 sm:p-8">
          {reviewRemoved ? (
            <>
              <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-danger-soft text-danger">
                <AlertIcon size={26} />
              </span>
              <h2 className="mt-4 font-display text-2xl font-black tracking-tight text-ink">
                This review was removed by moderation
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-ink-soft">
                Reviews that break BiteBoard&apos;s guidelines are hidden from restaurant pages and
                can no longer be edited or resubmitted. If you believe this was a mistake, please
                get in touch with our moderation team.
              </p>
              <div className="mt-6 flex flex-wrap gap-3">
                <Link
                  href={orderHref}
                  className="inline-flex h-12 items-center rounded-full bg-ink px-6 text-sm font-bold text-white transition-colors hover:bg-flame"
                >
                  Back to order
                </Link>
                <Link
                  href={`/restaurants/${order.restaurantSlug}`}
                  className="inline-flex h-12 items-center rounded-full border border-line bg-white px-6 text-sm font-semibold text-ink transition-colors hover:border-flame"
                >
                  Visit {order.restaurantName}
                </Link>
              </div>
            </>
          ) : order.status === "cancelled" ? (
            <>
              <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-danger-soft text-danger">
                <AlertIcon size={26} />
              </span>
              <h2 className="mt-4 font-display text-2xl font-black tracking-tight text-ink">
                This order was cancelled
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-ink-soft">
                Only delivered orders can be reviewed, so there&apos;s nothing to rate for{" "}
                {order.orderCode}. If you still crave {order.restaurantName}, you can place a fresh
                order any time.
              </p>
              <div className="mt-6 flex flex-wrap gap-3">
                <Link
                  href={`/restaurants/${order.restaurantSlug}`}
                  className="inline-flex h-12 items-center rounded-full bg-flame px-6 text-sm font-bold text-white transition-colors hover:bg-flame-dark"
                >
                  Order again
                </Link>
                <Link
                  href={orderHref}
                  className="inline-flex h-12 items-center rounded-full border border-line bg-white px-6 text-sm font-semibold text-ink transition-colors hover:border-flame"
                >
                  Back to order
                </Link>
              </div>
            </>
          ) : (
            <>
              <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-flame-soft text-flame">
                <ClockIcon size={26} />
              </span>
              <h2 className="mt-4 font-display text-2xl font-black tracking-tight text-ink">
                Reviews unlock after delivery
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-ink-soft">
                Your order {order.orderCode} from {order.restaurantName} is currently{" "}
                <span className="font-bold text-ink">
                  {(ORDER_STATUS_LABELS[order.status] ?? order.status).toLowerCase()}
                </span>
                . Once it has been delivered, you can rate it from 1 to 5 stars, write what stood
                out and attach up to three photos.
              </p>

              {activeStatus && (
                <div className="mt-6 flex flex-col gap-4 rounded-2xl border border-dashed border-line-dark bg-cream/70 p-4 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="text-sm font-bold text-ink">Already received your food?</p>
                    <p className="mt-1 max-w-sm text-xs leading-relaxed text-ink-soft">
                      This demo has no rider app — confirm delivery and this page will unlock the
                      review form right away.
                    </p>
                  </div>
                  <CompleteOrderButton orderId={order.orderId} orderCode={order.orderCode} />
                </div>
              )}

              <div className="mt-6 flex flex-wrap gap-3">
                <Link
                  href={orderHref}
                  className="inline-flex h-12 items-center rounded-full border border-line bg-white px-6 text-sm font-semibold text-ink transition-colors hover:border-flame"
                >
                  Back to order
                </Link>
              </div>
            </>
          )}
        </div>
      ) : (
        <div className="mt-7 grid items-start gap-6 lg:grid-cols-12">
          <div className="lg:col-span-8">
            <ReviewForm
              mode={isEdit ? "edit" : "create"}
              orderId={order.orderId}
              reviewId={existing?.reviewId}
              restaurantId={order.restaurantId}
              restaurantName={order.restaurantName}
              orderCode={order.orderCode}
              initialRating={existing?.rating ?? 0}
              initialText={existing?.reviewText ?? ""}
              initialImages={(existing?.imageIds ?? []).map((imageId) => ({ imageId }))}
              redirectTo={redirectTo}
              cancelHref={cancelHref}
              loginHref={loginHref}
            />
          </div>

          <aside className="space-y-5 lg:sticky lg:top-24 lg:col-span-4">
            <section className="card p-5" aria-labelledby="review-order-heading">
              <p className="eyebrow">Your order</p>
              <h2
                id="review-order-heading"
                className="mt-1.5 font-display text-xl font-black tracking-tight text-ink"
              >
                {order.restaurantName}
              </h2>
              <p className="mt-1 text-xs text-muted">
                {order.orderCode} · Delivered {formatDateTime(deliveredAt)}
              </p>

              <ul className="mt-4 space-y-2.5 border-t border-dashed border-line pt-4 text-sm">
                {order.items.map((item, index) => (
                  <li key={`${item.itemName}-${index}`} className="flex items-start justify-between gap-3">
                    <span className="min-w-0 leading-snug text-ink-soft">
                      <span className="font-bold text-ink">{item.quantity}×</span> {item.itemName}
                    </span>
                    <span className="shrink-0 font-semibold tabular-nums text-ink">
                      {formatINR(item.lineTotal)}
                    </span>
                  </li>
                ))}
              </ul>
              <div className="mt-4 flex items-center justify-between border-t border-dashed border-line pt-4 text-sm">
                <span className="font-semibold text-ink-soft">Order total</span>
                <span className="font-display text-xl font-black tabular-nums text-ink">
                  {formatINR(order.totalAmount)}
                </span>
              </div>
            </section>

            <section className="card p-5" aria-labelledby="review-tips-heading">
              <p className="eyebrow">Review tips</p>
              <h2
                id="review-tips-heading"
                className="mt-1.5 font-display text-xl font-black tracking-tight text-ink"
              >
                What makes a helpful review?
              </h2>
              <ul className="mt-4 space-y-3 text-sm text-ink-soft">
                {[
                  "Say what you ordered and whether it arrived hot and well packed.",
                  "Be honest about taste, portion size and value for money.",
                  "Mention delivery speed if it stood out — good or bad.",
                  "Keep it respectful: no personal attacks or private details.",
                ].map((tip) => (
                  <li key={tip} className="flex items-start gap-2.5">
                    <CheckIcon size={16} className="mt-0.5 shrink-0 text-basil" />
                    <span className="leading-relaxed">{tip}</span>
                  </li>
                ))}
              </ul>
              <p className="mt-4 flex items-start gap-2 rounded-2xl bg-basil-soft px-3.5 py-3 text-xs leading-relaxed text-basil">
                <ShieldCheckIcon size={15} className="mt-0.5 shrink-0" />
                <span>
                  Your review will carry a <span className="font-bold">Verified purchase</span>{" "}
                  badge because it&apos;s linked to a delivered order.
                </span>
              </p>
            </section>

            <p className="flex items-start gap-2 px-2 text-xs leading-relaxed text-muted">
              <StarIcon size={14} className="mt-0.5 shrink-0 text-gold" />
              Ratings are recalculated from approved reviews only, so edits and moderation changes
              are reflected immediately.
            </p>
          </aside>
        </div>
      )}
    </div>
  );
}
