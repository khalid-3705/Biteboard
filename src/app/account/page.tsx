import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ProfileForm } from "@/components/account/ProfileForm";
import {
  ArrowRightIcon,
  CheckIcon,
  PencilIcon,
  ReceiptIcon,
  ShieldCheckIcon,
  StarIcon,
} from "@/components/Icons";
import { DeleteReviewButton } from "@/components/reviews/DeleteReviewButton";
import { Stars } from "@/components/Stars";
import { getSessionUser } from "@/lib/auth";
import { avatarTone, cn, formatDate, formatDateTime, formatINR, initials, pluralize } from "@/lib/format";
import { getOrdersForUser, getUserReviews } from "@/lib/queries";

export const metadata: Metadata = {
  title: "My account",
  description: "Manage your BiteBoard profile and the reviews you've written.",
};

const AVATAR_TONES = [
  "bg-[#ffe3d3] text-[#b33a15]",
  "bg-[#dff3e7] text-[#1c7c54]",
  "bg-[#fdeecb] text-[#8a5600]",
  "bg-[#ece5fb] text-[#5b3a8c]",
  "bg-[#dcebfb] text-[#1d4f91]",
  "bg-[#fce0e4] text-[#a12a3a]",
];

export default async function AccountPage({
  searchParams,
}: {
  searchParams: Promise<{ updated?: string | string[] }>;
}) {
  const user = await getSessionUser();
  if (!user) redirect(`/login?next=${encodeURIComponent("/account")}`);

  const [orders, reviews, sp] = await Promise.all([
    getOrdersForUser(user.userId),
    getUserReviews(user.userId),
    searchParams,
  ]);

  const updatedParam = Array.isArray(sp.updated) ? sp.updated[0] : sp.updated;
  const justUpdated = updatedParam === "1";

  const delivered = orders.filter((o) => o.status === "completed");
  const pending = delivered.filter((o) => o.reviewId === null);
  const published = reviews.filter((r) => r.status === "approved");
  const removed = reviews.filter((r) => r.status === "removed");
  const totalSpent = orders
    .filter((o) => o.status !== "cancelled")
    .reduce((sum, o) => sum + o.totalAmount, 0);

  const stats = [
    { label: "Orders placed", value: orders.length, icon: <ReceiptIcon size={18} />, tone: "bg-flame-soft text-flame" },
    { label: "Delivered", value: delivered.length, icon: <CheckIcon size={18} />, tone: "bg-basil-soft text-basil" },
    { label: "Reviews published", value: published.length, icon: <StarIcon size={18} />, tone: "bg-[#fff4d6] text-[#8a5600]" },
    { label: "Awaiting review", value: pending.length, icon: <PencilIcon size={18} />, tone: "bg-plum-soft text-plum" },
  ];

  return (
    <div className="container-page py-8 sm:py-10">
      {justUpdated && (
        <div
          role="status"
          className="animate-pop mb-6 flex items-center gap-3 rounded-2xl border border-basil/25 bg-basil-soft px-4 py-3.5 text-sm font-semibold text-basil"
        >
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-basil text-white">
            <CheckIcon size={15} />
          </span>
          Your changes were saved. The restaurant&apos;s rating has been updated.
        </div>
      )}

      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow">Your account</p>
          <h1 className="mt-2 font-display text-4xl font-black tracking-tight text-ink sm:text-5xl">
            Hi, {user.name.split(" ")[0]}
          </h1>
          <p className="mt-2 text-sm text-ink-soft">
            Manage your profile, see your reviews and keep track of orders waiting for feedback.
          </p>
        </div>
        <Link
          href="/orders"
          className="inline-flex h-11 items-center gap-2 rounded-full bg-ink px-5 text-sm font-semibold text-white transition-colors hover:bg-flame"
        >
          <ReceiptIcon size={16} />
          View all orders
        </Link>
      </div>

      {/* Stats */}
      <dl className="mt-7 grid grid-cols-2 gap-4 lg:grid-cols-4">
        {stats.map((s) => (
          <div key={s.label} className="card flex items-center gap-3.5 p-4 sm:p-5">
            <span className={cn("flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl", s.tone)}>
              {s.icon}
            </span>
            <div className="min-w-0">
              <dt className="truncate text-xs font-semibold text-muted">{s.label}</dt>
              <dd className="font-display text-2xl font-black leading-tight text-ink">{s.value}</dd>
            </div>
          </div>
        ))}
      </dl>

      <div className="mt-7 grid items-start gap-6 lg:grid-cols-12">
        {/* Profile */}
        <aside className="space-y-5 lg:sticky lg:top-24 lg:col-span-4">
          <section className="card p-5 sm:p-6" aria-labelledby="profile-heading">
            <div className="flex items-center gap-3.5">
              <span
                aria-hidden
                className={cn(
                  "flex h-14 w-14 shrink-0 items-center justify-center rounded-full text-lg font-black",
                  AVATAR_TONES[avatarTone(user.name)]
                )}
              >
                {initials(user.name)}
              </span>
              <div className="min-w-0">
                <h2 id="profile-heading" className="truncate font-display text-xl font-black tracking-tight text-ink">
                  {user.name}
                </h2>
                <p className="truncate text-xs text-muted">{user.email}</p>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {user.role === "admin" && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-plum-soft px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-plum">
                      <ShieldCheckIcon size={11} />
                      Moderator
                    </span>
                  )}
                  <span className="rounded-full bg-cream px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-muted">
                    Member since {formatDate(user.createdAt)}
                  </span>
                </div>
              </div>
            </div>

            <div className="mt-5 border-t border-dashed border-line pt-1">
              <ProfileForm initialName={user.name} email={user.email} />
            </div>
          </section>

          {user.role === "admin" && (
            <Link
              href="/admin"
              className="flex items-center justify-between gap-3 rounded-3xl border border-plum/20 bg-plum-soft/60 p-5 transition-colors hover:border-plum/40"
            >
              <div className="flex items-center gap-3">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-plum text-white">
                  <ShieldCheckIcon size={20} />
                </span>
                <div>
                  <p className="text-sm font-bold text-ink">Moderation dashboard</p>
                  <p className="text-xs text-muted">
                    Review reported content as a BiteBoard moderator.
                  </p>
                </div>
              </div>
              <ArrowRightIcon size={18} className="shrink-0 text-plum" />
            </Link>
          )}

          <div className="rounded-3xl border border-dashed border-line-dark bg-white/70 p-5 text-sm">
            <p className="font-bold text-ink">Your BiteBoard so far</p>
            <p className="mt-1.5 text-xs leading-relaxed text-ink-soft">
              You&apos;ve ordered {orders.length} {pluralize(orders.length, "time")} and spent{" "}
              <span className="font-bold text-ink">{formatINR(totalSpent)}</span> on BiteBoard (excluding
              cancelled orders).
            </p>
          </div>
        </aside>

        {/* Pending + Reviews */}
        <div className="space-y-6 lg:col-span-8">
          {/* Pending reviews */}
          <section aria-labelledby="pending-heading">
            <div className="flex items-end justify-between gap-3">
              <div>
                <h2 id="pending-heading" className="font-display text-2xl font-black tracking-tight text-ink sm:text-3xl">
                  Orders awaiting your review
                </h2>
                <p className="mt-1 text-sm text-ink-soft">
                  Delivered orders you haven&apos;t reviewed yet. Each can be reviewed once.
                </p>
              </div>
            </div>

            {pending.length === 0 ? (
              <div className="mt-4 flex items-center gap-3 rounded-2xl border border-dashed border-line bg-white px-4 py-4 text-sm text-ink-soft">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-basil-soft text-basil">
                  <CheckIcon size={17} />
                </span>
                <p>You&apos;re all caught up — every delivered order has a review.</p>
              </div>
            ) : (
              <ul className="mt-4 space-y-3">
                {pending.map((order) => (
                  <li
                    key={order.orderId}
                    className="card flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5"
                  >
                    <div className="flex min-w-0 items-center gap-3.5">
                      <div className="h-14 w-14 shrink-0 overflow-hidden rounded-2xl bg-cream-dark">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={order.restaurantImage}
                          alt=""
                          className="h-full w-full object-cover"
                        />
                      </div>
                      <div className="min-w-0">
                        <p className="truncate font-display text-lg font-bold tracking-tight text-ink">
                          {order.restaurantName}
                        </p>
                        <p className="truncate text-xs text-muted">
                          {order.orderCode} · Delivered{" "}
                          {formatDate(order.completedAt ?? order.createdAt)} ·{" "}
                          {formatINR(order.totalAmount)}
                        </p>
                      </div>
                    </div>
                    <div className="flex shrink-0 flex-wrap gap-2">
                      <Link
                        href={`/orders/${order.orderId}`}
                        className="inline-flex h-10 items-center rounded-full border border-line bg-white px-4 text-xs font-semibold text-ink-soft transition-colors hover:border-flame hover:text-flame"
                      >
                        View order
                      </Link>
                      <Link
                        href={`/orders/${order.orderId}/review?from=account`}
                        className="inline-flex h-10 items-center gap-1.5 rounded-full bg-flame px-4 text-xs font-bold text-white transition-colors hover:bg-flame-dark"
                      >
                        <PencilIcon size={14} />
                        Write a review
                      </Link>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* My reviews */}
          <section aria-labelledby="my-reviews-heading">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 id="my-reviews-heading" className="font-display text-2xl font-black tracking-tight text-ink sm:text-3xl">
                  My reviews
                </h2>
                <p className="mt-1 text-sm text-ink-soft">
                  {reviews.length === 0
                    ? "Reviews you write will appear here."
                    : `${published.length} published${removed.length > 0 ? ` · ${removed.length} removed by moderation` : ""}. Edit or delete them any time.`}
                </p>
              </div>
            </div>

            {reviews.length === 0 ? (
              <div className="card mt-4 flex flex-col items-center px-6 py-12 text-center">
                <span className="flex h-16 w-16 items-center justify-center rounded-full bg-flame-soft text-flame">
                  <StarIcon size={28} />
                </span>
                <h3 className="mt-4 font-display text-2xl font-black tracking-tight text-ink">
                  You haven&apos;t reviewed anything yet
                </h3>
                <p className="mt-2 max-w-sm text-sm leading-relaxed text-ink-soft">
                  Once an order is delivered, come back here to rate it from 1 to 5 stars and share
                  what stood out. Your review carries a verified-purchase badge.
                </p>
                <Link
                  href="/orders"
                  className="mt-5 inline-flex h-11 items-center gap-2 rounded-full bg-ink px-5 text-sm font-semibold text-white transition-colors hover:bg-flame"
                >
                  Go to my orders
                  <ArrowRightIcon size={15} />
                </Link>
              </div>
            ) : (
              <ul className="mt-4 space-y-4">
                {reviews.map((review) => {
                  const isRemoved = review.status === "removed";
                  const edited = review.updatedAt !== review.createdAt;
                  const restaurantName = review.restaurantName ?? "this restaurant";
                  return (
                    <li
                      key={review.reviewId}
                      className={cn(
                        "card p-5 sm:p-6",
                        isRemoved && "border-danger/20 bg-cream/60"
                      )}
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0">
                          <h3 className="font-display text-xl font-black tracking-tight text-ink">
                            {review.restaurantSlug ? (
                              <Link
                                href={`/restaurants/${review.restaurantSlug}#reviews`}
                                className="transition-colors hover:text-flame"
                              >
                                {restaurantName}
                              </Link>
                            ) : (
                              restaurantName
                            )}
                          </h3>
                          <p className="mt-0.5 text-xs text-muted">
                            {formatDateTime(review.createdAt)}
                            {edited ? " · edited" : ""} · Order {review.orderCode}
                          </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          {isRemoved ? (
                            <span className="rounded-full bg-danger-soft px-2.5 py-1 text-[11px] font-bold text-danger">
                              Removed by moderation
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 rounded-full bg-basil-soft px-2.5 py-1 text-[11px] font-bold text-basil">
                              <CheckIcon size={12} />
                              Published
                            </span>
                          )}
                          <span className="inline-flex items-center gap-1.5 rounded-full bg-cream px-2.5 py-1">
                            <Stars value={review.rating} size={13} />
                            <span className="text-xs font-bold text-ink">{review.rating}/5</span>
                          </span>
                        </div>
                      </div>

                      {isRemoved && (
                        <p className="mt-3 rounded-xl border border-danger/20 bg-danger-soft px-3 py-2.5 text-xs leading-relaxed text-danger">
                          This review broke BiteBoard&apos;s guidelines and is hidden from{" "}
                          {restaurantName}&apos;s page. It no longer counts towards the
                          restaurant&apos;s rating and can&apos;t be edited.
                        </p>
                      )}

                      <p className="mt-3 whitespace-pre-line break-words text-[15px] leading-relaxed text-ink-soft">
                        {review.reviewText}
                      </p>

                      {review.imageIds.length > 0 && (
                        <div className="mt-3.5 flex flex-wrap gap-2">
                          {review.imageIds.map((imageId) => (
                            <span
                              key={imageId}
                              className="block h-20 w-20 overflow-hidden rounded-2xl border border-line bg-cream-dark sm:h-24 sm:w-24"
                            >
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img
                                src={`/api/images/${imageId}`}
                                alt={`Photo from your review of ${restaurantName}`}
                                loading="lazy"
                                className="h-full w-full object-cover"
                              />
                            </span>
                          ))}
                        </div>
                      )}

                      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-dashed border-line pt-3.5">
                        <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted">
                          Order {review.orderCode}
                        </p>
                        <div className="flex flex-wrap items-center gap-2">
                          {!isRemoved && (
                            <Link
                              href={`/orders/${review.orderId}/review?from=account`}
                              className="inline-flex h-10 items-center gap-1.5 rounded-full border border-line bg-white px-4 text-xs font-semibold text-ink-soft transition-colors hover:border-flame hover:text-flame"
                            >
                              <PencilIcon size={14} />
                              Edit review
                            </Link>
                          )}
                          <DeleteReviewButton
                            reviewId={review.reviewId}
                            restaurantName={restaurantName}
                            redirectTo="/account"
                            variant="button"
                          />
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
