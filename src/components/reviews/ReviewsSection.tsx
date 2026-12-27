"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { trackEvent } from "@/lib/analytics";
import { REPORT_REASONS } from "@/lib/constants";
import { avatarTone, cn, formatDate, initials, pluralize } from "@/lib/format";
import type { EligibleOrder, ReviewView } from "@/lib/types";
import {
  AlertIcon,
  ArrowLeftIcon,
  ArrowRightIcon,
  CheckIcon,
  FlagIcon,
  PencilIcon,
  ShieldCheckIcon,
  StarIcon,
  XIcon,
} from "../Icons";
import { Stars } from "../Stars";
import { useToast } from "../ToastProvider";
import { DeleteReviewButton } from "./DeleteReviewButton";

type SortKey = "newest" | "highest" | "lowest";
type FilterKey = "all" | "photos" | "5" | "4" | "3" | "2" | "1";

const SORTS: Array<{ value: SortKey; label: string }> = [
  { value: "newest", label: "Newest" },
  { value: "highest", label: "Highest rated" },
  { value: "lowest", label: "Lowest rated" },
];

const INITIAL_VISIBLE = 4;

const AVATAR_TONES = [
  "bg-[#ffe3d3] text-[#b33a15]",
  "bg-[#dff3e7] text-[#1c7c54]",
  "bg-[#fdeecb] text-[#8a5600]",
  "bg-[#ece5fb] text-[#5b3a8c]",
  "bg-[#dcebfb] text-[#1d4f91]",
  "bg-[#fce0e4] text-[#a12a3a]",
];

/**
 * Restaurant reviews: rating summary + 1–5 breakdown, sorting, filtering,
 * photo lightbox, reporting, and owner edit/delete actions. Fires
 * `review_section_viewed` the first time it scrolls into view.
 */
export function ReviewsSection({
  restaurantId,
  restaurantSlug,
  restaurantName,
  reviews,
  viewerId,
  eligibleOrders,
  loginHref,
}: {
  restaurantId: number;
  restaurantSlug: string;
  restaurantName: string;
  reviews: ReviewView[];
  viewerId: number | null;
  eligibleOrders: EligibleOrder[];
  loginHref: string;
}) {
  const sectionRef = useRef<HTMLElement>(null);
  const viewedRef = useRef(false);

  const [sort, setSort] = useState<SortKey>("newest");
  const [filter, setFilter] = useState<FilterKey>("all");
  const [visibleCount, setVisibleCount] = useState(INITIAL_VISIBLE);
  const [reportedIds, setReportedIds] = useState<Set<number>>(
    () => new Set(reviews.filter((r) => r.reportedByViewer).map((r) => r.reviewId))
  );
  const [reportingId, setReportingId] = useState<number | null>(null);
  const [lightbox, setLightbox] = useState<{ imageIds: number[]; index: number } | null>(null);

  // Fire review_section_viewed once, when the section first becomes visible.
  useEffect(() => {
    const node = sectionRef.current;
    if (!node || viewedRef.current) return;
    const fire = () => {
      if (viewedRef.current) return;
      viewedRef.current = true;
      trackEvent("review_section_viewed", {
        restaurantId,
        restaurantName,
        totalReviews: reviews.length,
      });
    };
    if (typeof IntersectionObserver === "undefined") {
      fire();
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            fire();
            observer.disconnect();
            break;
          }
        }
      },
      { threshold: 0.15 }
    );
    observer.observe(node);
    return () => observer.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const total = reviews.length;
  const average = useMemo(
    () => (total > 0 ? reviews.reduce((sum, r) => sum + r.rating, 0) / total : 0),
    [reviews, total]
  );
  const withPhotos = useMemo(() => reviews.filter((r) => r.imageIds.length > 0).length, [reviews]);
  const distribution = useMemo(() => {
    const counts = [0, 0, 0, 0, 0];
    for (const r of reviews) {
      if (r.rating >= 1 && r.rating <= 5) counts[r.rating - 1] += 1;
    }
    return [5, 4, 3, 2, 1].map((star) => ({
      star,
      count: counts[star - 1],
      pct: total > 0 ? (counts[star - 1] / total) * 100 : 0,
    }));
  }, [reviews, total]);

  const filtered = useMemo(() => {
    let items = reviews;
    if (filter === "photos") items = items.filter((r) => r.imageIds.length > 0);
    else if (filter !== "all") {
      const star = Number(filter);
      items = items.filter((r) => r.rating === star);
    }
    const sorted = [...items];
    if (sort === "highest") {
      sorted.sort((a, b) => b.rating - a.rating || b.createdAt.localeCompare(a.createdAt));
    } else if (sort === "lowest") {
      sorted.sort((a, b) => a.rating - b.rating || b.createdAt.localeCompare(a.createdAt));
    } else {
      sorted.sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.reviewId - a.reviewId);
    }
    return sorted;
  }, [reviews, filter, sort]);

  const shown = filtered.slice(0, visibleCount);
  const remaining = filtered.length - shown.length;

  function changeFilter(next: FilterKey) {
    setFilter(next);
    setVisibleCount(INITIAL_VISIBLE);
  }

  function changeSort(next: SortKey) {
    setSort(next);
    setVisibleCount(INITIAL_VISIBLE);
  }

  const chips: Array<{ key: FilterKey; label: string; count: number }> = [
    { key: "all", label: "All reviews", count: total },
    { key: "photos", label: "With photos", count: withPhotos },
    ...([5, 4, 3, 2, 1] as const)
      .map((star) => ({
        key: String(star) as FilterKey,
        label: `${star} star`,
        count: distribution.find((d) => d.star === star)?.count ?? 0,
      }))
      .filter((c) => c.count > 0),
  ];

  return (
    <section
      id="reviews"
      ref={sectionRef}
      aria-labelledby="reviews-heading"
      className="container-page scroll-mt-24 pt-14 sm:pt-16"
    >
      <div className="max-w-2xl">
        <p className="eyebrow">Reviews</p>
        <h2
          id="reviews-heading"
          className="mt-2 font-display text-3xl font-black tracking-tight text-ink sm:text-4xl"
        >
          {total === 0 ? "No reviews yet" : "What verified diners say"}
        </h2>
        <p className="mt-2.5 text-[15px] leading-relaxed text-ink-soft">
          Only customers with a delivered order from {restaurantName} can leave a review — one
          review per order, and every review is marked as a verified purchase.
        </p>
      </div>

      {/* CTA for delivered, not-yet-reviewed orders */}
      {eligibleOrders.length > 0 && (
        <div className="mt-6 flex flex-col gap-4 rounded-3xl border border-flame/25 bg-gradient-to-r from-flame-soft via-white to-white p-5 shadow-[var(--shadow-card)] sm:flex-row sm:items-center sm:justify-between sm:p-6">
          <div className="flex items-start gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-flame text-white shadow-[var(--shadow-float)]">
              <PencilIcon size={20} />
            </span>
            <div>
              <p className="font-display text-xl font-bold tracking-tight text-ink">
                {eligibleOrders.length === 1
                  ? "You have a delivered order to review"
                  : `You have ${eligibleOrders.length} delivered orders to review`}
              </p>
              <p className="mt-0.5 text-sm text-ink-soft">
                Order {eligibleOrders[0].orderCode} from {restaurantName} arrived — tell everyone
                how it was.
              </p>
            </div>
          </div>
          <div className="flex shrink-0 flex-wrap gap-2">
            {eligibleOrders.slice(0, 3).map((order) => (
              <Link
                key={order.orderId}
                href={`/orders/${order.orderId}/review`}
                className="inline-flex h-11 items-center gap-2 rounded-full bg-flame px-5 text-sm font-bold text-white transition-colors hover:bg-flame-dark"
              >
                <PencilIcon size={16} />
                Write a review
                {eligibleOrders.length > 1 ? ` · ${order.orderCode}` : ""}
              </Link>
            ))}
            {eligibleOrders.length > 3 && (
              <Link
                href="/orders"
                className="inline-flex h-11 items-center rounded-full border border-line bg-white px-5 text-sm font-semibold text-ink-soft transition-colors hover:border-flame hover:text-flame"
              >
                +{eligibleOrders.length - 3} more
              </Link>
            )}
          </div>
        </div>
      )}

      {total === 0 ? (
        <div className="card relative mt-6 overflow-hidden px-6 py-12 text-center sm:py-16">
          <div
            aria-hidden
            className="pointer-events-none absolute -right-10 -top-10 h-44 w-44 rounded-full bg-flame/10 blur-2xl"
          />
          <div
            aria-hidden
            className="pointer-events-none absolute -bottom-12 -left-10 h-44 w-44 rounded-full bg-ember/20 blur-2xl"
          />
          <div className="relative">
            <div className="mx-auto flex items-center justify-center gap-1.5" aria-hidden>
              {[0, 1, 2, 3, 4].map((i) => (
                <StarIcon
                  key={i}
                  size={i === 2 ? 44 : 30}
                  className={i % 2 === 0 ? "text-line-dark" : "text-gold/70"}
                />
              ))}
            </div>
            <h3 className="mt-5 font-display text-3xl font-black tracking-tight text-ink">
              Be the first to review {restaurantName}
            </h3>
            <p className="mx-auto mt-3 max-w-md text-[15px] leading-relaxed text-ink-soft">
              Nobody has shared their experience here yet. Order something you like — once it&apos;s
              delivered, your rating and words will help the next hungry person decide.
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <a
                href="#menu"
                className="inline-flex h-12 items-center rounded-full bg-flame px-6 text-sm font-bold text-white transition-colors hover:bg-flame-dark"
              >
                Browse the menu
              </a>
              {eligibleOrders.length > 0 && (
                <Link
                  href={`/orders/${eligibleOrders[0].orderId}/review`}
                  className="inline-flex h-12 items-center gap-2 rounded-full border border-ink/15 bg-white px-6 text-sm font-semibold text-ink transition-colors hover:border-flame"
                >
                  <PencilIcon size={16} />
                  Write your review
                </Link>
              )}
            </div>
          </div>
        </div>
      ) : (
        <>
          {/* Rating summary + breakdown */}
          <div className="mt-6 grid gap-7 rounded-[2rem] border border-line bg-white p-6 shadow-[var(--shadow-card)] sm:grid-cols-12 sm:p-7">
            <div className="flex flex-col items-start justify-center sm:col-span-4 sm:border-r sm:border-dashed sm:border-line sm:pr-6">
              <div className="flex items-end gap-3">
                <p className="font-display text-[64px] font-black leading-none tracking-tight text-ink">
                  {average.toFixed(1)}
                </p>
                <div className="pb-1.5">
                  <Stars value={average} size={20} />
                  <p className="mt-1.5 text-xs font-semibold text-muted">out of 5 stars</p>
                </div>
              </div>
              <p className="mt-3 text-sm text-ink-soft">
                Based on <span className="font-bold text-ink">{total}</span>{" "}
                {pluralize(total, "verified review")}
              </p>
              <p className="mt-0.5 text-xs text-muted">
                {withPhotos > 0
                  ? `${withPhotos} with photo${withPhotos === 1 ? "" : "s"}`
                  : "No photos yet"}
              </p>
            </div>

            <div className="space-y-1 sm:col-span-8 sm:pl-2">
              <p className="mb-2 text-xs font-bold uppercase tracking-[0.14em] text-muted">
                Rating breakdown
              </p>
              {distribution.map((row) => {
                const active = filter === String(row.star);
                return (
                  <button
                    key={row.star}
                    type="button"
                    onClick={() => changeFilter(active ? "all" : (String(row.star) as FilterKey))}
                    aria-label={`Show ${row.star} star reviews (${row.count})`}
                    aria-pressed={active}
                    className={cn(
                      "flex w-full items-center gap-3 rounded-xl px-2 py-1.5 text-left transition-colors hover:bg-cream",
                      active && "bg-cream"
                    )}
                  >
                    <span className="flex w-11 shrink-0 items-center gap-1 text-xs font-bold text-ink-soft">
                      {row.star}
                      <StarIcon size={12} className="text-gold" />
                    </span>
                    <span className="h-2.5 flex-1 overflow-hidden rounded-full bg-cream-dark">
                      <span
                        className={cn(
                          "block h-full rounded-full transition-[width] duration-500",
                          active ? "bg-flame" : "bg-gold"
                        )}
                        style={{ width: `${row.pct}%` }}
                      />
                    </span>
                    <span className="w-[86px] shrink-0 text-right text-xs tabular-nums text-muted">
                      {row.count} · {Math.round(row.pct)}%
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Sort + filter */}
          <div className="mt-8 flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div
                role="group"
                aria-label="Sort reviews"
                className="inline-flex rounded-full border border-line bg-white p-1 shadow-sm"
              >
                {SORTS.map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    aria-pressed={sort === option.value}
                    onClick={() => changeSort(option.value)}
                    className={cn(
                      "rounded-full px-3.5 py-2 text-xs font-bold transition-colors sm:px-4 sm:text-[13px]",
                      sort === option.value
                        ? "bg-ink text-white"
                        : "text-ink-soft hover:text-ink"
                    )}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
              <p className="text-xs text-muted" aria-live="polite">
                Showing {shown.length} of {filtered.length}{" "}
                {pluralize(filtered.length, "review")}
                {filter !== "all" ? ` · filtered from ${total}` : ""}
              </p>
            </div>

            <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">
              {chips.map((chip) => {
                const active = filter === chip.key;
                return (
                  <button
                    key={chip.key}
                    type="button"
                    aria-pressed={active}
                    onClick={() => changeFilter(active && chip.key !== "all" ? "all" : chip.key)}
                    className={cn(
                      "inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3.5 py-2 text-[13px] font-semibold transition-colors",
                      active
                        ? "border-flame bg-flame text-white"
                        : "border-line bg-white text-ink-soft hover:border-flame hover:text-flame"
                    )}
                  >
                    {chip.label}
                    <span
                      className={cn(
                        "rounded-full px-1.5 py-0.5 text-[11px] font-bold tabular-nums",
                        active ? "bg-white/20 text-white" : "bg-cream text-muted"
                      )}
                    >
                      {chip.count}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Review list */}
          {filtered.length === 0 ? (
            <div className="mt-6 rounded-3xl border border-dashed border-line-dark bg-white px-6 py-12 text-center">
              <p className="font-display text-xl font-bold text-ink">
                No {filter === "photos" ? "reviews with photos" : `${filter}-star reviews`} yet
              </p>
              <p className="mt-1.5 text-sm text-ink-soft">
                Try another filter to see what other diners thought.
              </p>
              <button
                type="button"
                onClick={() => changeFilter("all")}
                className="mt-4 inline-flex h-11 items-center rounded-full bg-ink px-5 text-sm font-semibold text-white transition-colors hover:bg-flame"
              >
                Show all {total} {pluralize(total, "review")}
              </button>
            </div>
          ) : (
            <div className="mt-6 space-y-4">
              {shown.map((review) => {
                const isOwn = viewerId !== null && review.userId === viewerId;
                const reported = reportedIds.has(review.reviewId);
                const edited = review.updatedAt !== review.createdAt;
                return (
                  <article
                    key={review.reviewId}
                    className="rounded-3xl border border-line bg-white p-5 shadow-[var(--shadow-card)] sm:p-6"
                  >
                    <header className="flex flex-wrap items-start justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-3">
                        <span
                          aria-hidden
                          className={cn(
                            "flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-sm font-bold",
                            AVATAR_TONES[avatarTone(review.userName)]
                          )}
                        >
                          {initials(review.userName)}
                        </span>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                            <p className="truncate text-sm font-bold text-ink">
                              {review.userName}
                            </p>
                            {isOwn && (
                              <span className="rounded-full bg-ink px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
                                You
                              </span>
                            )}
                            {review.isVerified && (
                              <span className="inline-flex items-center gap-1 rounded-full bg-basil-soft px-2 py-0.5 text-[11px] font-bold text-basil">
                                <ShieldCheckIcon size={12} />
                                Verified purchase
                              </span>
                            )}
                          </div>
                          <p className="mt-1 text-xs text-muted">
                            {formatDate(review.createdAt)}
                            {edited ? " · edited" : ""} · Order {review.orderCode}
                          </p>
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-2">
                        <span className="rounded-lg bg-ink px-2 py-1 text-xs font-extrabold leading-none text-white">
                          {review.rating}.0
                        </span>
                        <Stars value={review.rating} size={15} />
                      </div>
                    </header>

                    <p className="mt-4 whitespace-pre-line break-words text-[15px] leading-relaxed text-ink-soft">
                      {review.reviewText}
                    </p>

                    {review.imageIds.length > 0 && (
                      <div className="mt-4 flex flex-wrap gap-2">
                        {review.imageIds.map((imageId, imageIndex) => (
                          <button
                            key={imageId}
                            type="button"
                            onClick={() =>
                              setLightbox({ imageIds: review.imageIds, index: imageIndex })
                            }
                            aria-label={`Open photo ${imageIndex + 1} of ${review.imageIds.length} from ${review.userName}'s review`}
                            className="group relative h-24 w-24 overflow-hidden rounded-2xl border border-line bg-cream-dark sm:h-28 sm:w-28"
                          >
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={`/api/images/${imageId}`}
                              alt={`Photo ${imageIndex + 1} from ${review.userName}'s review of ${restaurantName}`}
                              loading="lazy"
                              className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-110"
                            />
                          </button>
                        ))}
                      </div>
                    )}

                    <footer className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-dashed border-line pt-3.5">
                      <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-muted">
                        <ShieldCheckIcon size={13} className="text-basil" />
                        Ordered &amp; received via BiteBoard
                      </p>

                      <div className="flex flex-wrap items-center gap-1">
                        {isOwn ? (
                          <>
                            <Link
                              href={`/orders/${review.orderId}/review?from=restaurant`}
                              className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1.5 text-xs font-semibold text-ink-soft transition-colors hover:bg-cream hover:text-flame"
                            >
                              <PencilIcon size={14} />
                              Edit
                            </Link>
                            <DeleteReviewButton
                              reviewId={review.reviewId}
                              restaurantName={restaurantName}
                            />
                          </>
                        ) : reported ? (
                          <span className="inline-flex items-center gap-1.5 rounded-full bg-cream px-2.5 py-1.5 text-xs font-semibold text-muted">
                            <CheckIcon size={14} />
                            Reported — moderators will review it
                          </span>
                        ) : viewerId === null ? (
                          <Link
                            href={loginHref}
                            className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1.5 text-xs font-semibold text-muted transition-colors hover:bg-cream hover:text-ink"
                          >
                            <FlagIcon size={14} />
                            Log in to report
                          </Link>
                        ) : (
                          <button
                            type="button"
                            onClick={() =>
                              setReportingId(reportingId === review.reviewId ? null : review.reviewId)
                            }
                            aria-expanded={reportingId === review.reviewId}
                            className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1.5 text-xs font-semibold text-muted transition-colors hover:bg-danger-soft hover:text-danger"
                          >
                            <FlagIcon size={14} />
                            Report
                          </button>
                        )}
                      </div>
                    </footer>

                    {reportingId === review.reviewId && !isOwn && !reported && (
                      <ReportForm
                        reviewId={review.reviewId}
                        restaurantId={restaurantId}
                        loginHref={loginHref}
                        onCancel={() => setReportingId(null)}
                        onReported={() => {
                          setReportedIds((prev) => new Set(prev).add(review.reviewId));
                          setReportingId(null);
                        }}
                      />
                    )}
                  </article>
                );
              })}
            </div>
          )}

          {remaining > 0 && (
            <div className="mt-7 text-center">
              <button
                type="button"
                onClick={() => setVisibleCount((v) => v + INITIAL_VISIBLE)}
                className="inline-flex h-12 items-center gap-2 rounded-full border border-ink/15 bg-white px-6 text-sm font-bold text-ink transition-colors hover:border-flame hover:text-flame"
              >
                Show {Math.min(INITIAL_VISIBLE, remaining)} more{" "}
                {pluralize(remaining, "review")}
                <ArrowRightIcon size={16} className="rotate-90" />
              </button>
              <p className="mt-2 text-xs text-muted">
                {remaining} more {pluralize(remaining, "review")} hidden
              </p>
            </div>
          )}

          {/* How to review */}
          {viewerId === null && (
            <div className="mt-8 flex flex-col items-start justify-between gap-4 rounded-3xl border border-dashed border-line-dark bg-white/70 p-5 sm:flex-row sm:items-center">
              <p className="text-sm leading-relaxed text-ink-soft">
                <span className="font-bold text-ink">Ordered here before?</span> Log in to write a
                review, report a review, or manage your existing reviews.
              </p>
              <div className="flex shrink-0 gap-2">
                <Link
                  href={loginHref}
                  className="inline-flex h-10 items-center rounded-full bg-ink px-5 text-sm font-semibold text-white transition-colors hover:bg-flame"
                >
                  Log in
                </Link>
                <Link
                  href={`/signup?next=${encodeURIComponent(`/restaurants/${restaurantSlug}#reviews`)}`}
                  className="inline-flex h-10 items-center rounded-full border border-line bg-white px-5 text-sm font-semibold text-ink transition-colors hover:border-flame"
                >
                  Sign up
                </Link>
              </div>
            </div>
          )}
        </>
      )}

      {lightbox && (
        <Lightbox
          imageIds={lightbox.imageIds}
          index={lightbox.index}
          onIndex={(index) => setLightbox((prev) => (prev ? { ...prev, index } : prev))}
          onClose={() => setLightbox(null)}
        />
      )}
    </section>
  );
}

function ReportForm({
  reviewId,
  restaurantId,
  loginHref,
  onCancel,
  onReported,
}: {
  reviewId: number;
  restaurantId: number;
  loginHref: string;
  onCancel: () => void;
  onReported: () => void;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [reason, setReason] = useState("");
  const [detail, setDetail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    if (!reason) {
      setError("Choose a reason for reporting this review.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/reviews/${reviewId}/report`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason, detail }),
      });
      const data = (await res.json().catch(() => null)) as { error?: string } | null;
      if (res.status === 401) {
        router.push(loginHref);
        return;
      }
      if (res.ok) {
        trackEvent("review_reported", { reviewId, restaurantId, reason });
        toast("Thanks — our moderators will take a look.", "success");
        onReported();
        return;
      }
      setError(data?.error ?? "We couldn't submit your report right now. Please try again.");
      setBusy(false);
    } catch {
      setError("We couldn't reach BiteBoard. Check your connection and try again.");
      setBusy(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="animate-fade-in mt-4 rounded-2xl border border-line bg-cream/70 p-4 sm:p-5"
      aria-label="Report this review"
    >
      <p className="text-sm font-bold text-ink">Report this review</p>
      <p className="mt-0.5 text-xs leading-relaxed text-muted">
        Reports go to the BiteBoard moderation team. The reviewer won&apos;t be told who reported
        them.
      </p>

      {error && (
        <p
          role="alert"
          className="mt-3 flex items-start gap-2 rounded-xl border border-danger/25 bg-danger-soft px-3 py-2.5 text-xs font-semibold text-danger"
        >
          <AlertIcon size={15} className="mt-0.5 shrink-0" />
          {error}
        </p>
      )}

      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <label className="block">
          <span className="label text-xs">Reason</span>
          <select
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            disabled={busy}
            className="field h-11 py-0"
            aria-label="Reason for reporting"
          >
            <option value="">Choose a reason…</option>
            {REPORT_REASONS.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className="label text-xs">
            Details <span className="font-normal text-muted">(optional)</span>
          </span>
          <input
            value={detail}
            onChange={(e) => setDetail(e.target.value)}
            disabled={busy}
            maxLength={300}
            placeholder="Anything that helps us review it"
            className="field h-11"
          />
        </label>
      </div>

      <div className="mt-4 flex justify-end gap-2">
        <button
          type="button"
          onClick={onCancel}
          disabled={busy}
          className="h-10 rounded-full border border-line bg-white px-4 text-xs font-semibold text-ink-soft transition-colors hover:border-ink/30 disabled:opacity-60"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={busy}
          className="inline-flex h-10 items-center gap-2 rounded-full bg-danger px-5 text-xs font-bold text-white transition-colors hover:bg-[#a82525] disabled:opacity-60"
        >
          <FlagIcon size={14} />
          {busy ? "Submitting…" : "Submit report"}
        </button>
      </div>
    </form>
  );
}

function Lightbox({
  imageIds,
  index,
  onIndex,
  onClose,
}: {
  imageIds: number[];
  index: number;
  onIndex: (index: number) => void;
  onClose: () => void;
}) {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
      if (event.key === "ArrowRight") onIndex((index + 1) % imageIds.length);
      if (event.key === "ArrowLeft") onIndex((index - 1 + imageIds.length) % imageIds.length);
    };
    document.addEventListener("keydown", onKeyDown);
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previous;
    };
  }, [imageIds.length, index, onClose, onIndex]);

  const current = imageIds[index] ?? imageIds[0];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Review photo viewer"
      className="animate-fade-in fixed inset-0 z-[150] flex flex-col items-center justify-center bg-ink/90 p-4 backdrop-blur-sm"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <button
        type="button"
        onClick={onClose}
        aria-label="Close photo viewer"
        className="absolute right-4 top-4 flex h-11 w-11 items-center justify-center rounded-full bg-white/10 text-white transition-colors hover:bg-white/25"
      >
        <XIcon size={22} />
      </button>

      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={`/api/images/${current}`}
        alt={`Review photo ${index + 1} of ${imageIds.length}`}
        className="max-h-[78vh] max-w-full rounded-2xl object-contain shadow-2xl"
      />

      {imageIds.length > 1 && (
        <div className="mt-5 flex items-center gap-4">
          <button
            type="button"
            onClick={() => onIndex((index - 1 + imageIds.length) % imageIds.length)}
            aria-label="Previous photo"
            className="flex h-11 w-11 items-center justify-center rounded-full bg-white/10 text-white transition-colors hover:bg-white/25"
          >
            <ArrowLeftIcon size={20} />
          </button>
          <span className="text-sm font-semibold tabular-nums text-white/85">
            {index + 1} / {imageIds.length}
          </span>
          <button
            type="button"
            onClick={() => onIndex((index + 1) % imageIds.length)}
            aria-label="Next photo"
            className="flex h-11 w-11 items-center justify-center rounded-full bg-white/10 text-white transition-colors hover:bg-white/25"
          >
            <ArrowRightIcon size={20} />
          </button>
        </div>
      )}
    </div>
  );
}
