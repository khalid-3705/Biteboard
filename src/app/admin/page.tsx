import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ModerationActions } from "@/components/admin/ModerationActions";
import {
  AlertIcon,
  ArrowRightIcon,
  BanknoteIcon,
  CheckIcon,
  FlagIcon,
  ReceiptIcon,
  ShieldCheckIcon,
  SparklesIcon,
  StarIcon,
  TrashIcon,
  UserIcon,
} from "@/components/Icons";
import { Stars } from "@/components/Stars";
import { getSessionUser } from "@/lib/auth";
import { avatarTone, cn, formatDateTime, initials, pluralize } from "@/lib/format";
import { getAdminStats, getModerationQueue, getRecentlyRemovedReviews } from "@/lib/queries";
import type { ModerationReview } from "@/lib/types";

export const metadata: Metadata = {
  title: "Moderation",
  description: "BiteBoard trust & safety dashboard for moderators.",
  robots: { index: false },
};

const AVATAR_TONES = [
  "bg-[#ffe3d3] text-[#b33a15]",
  "bg-[#dff3e7] text-[#1c7c54]",
  "bg-[#fdeecb] text-[#8a5600]",
  "bg-[#ece5fb] text-[#5b3a8c]",
  "bg-[#dcebfb] text-[#1d4f91]",
  "bg-[#fce0e4] text-[#a12a3a]",
];

const REPORT_STATUS_TONES: Record<string, string> = {
  open: "bg-danger-soft text-danger",
  resolved: "bg-basil-soft text-basil",
  dismissed: "bg-cream text-muted",
};

function formatINRCompact(value: number): string {
  if (value >= 100000) return `₹${(value / 100000).toFixed(2)}L`;
  if (value >= 1000) return `₹${(value / 1000).toFixed(1)}k`;
  return `₹${Math.round(value)}`;
}

function ReviewBody({ review }: { review: ModerationReview }) {
  return (
    <>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <span
            aria-hidden
            className={cn(
              "flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-xs font-bold",
              AVATAR_TONES[avatarTone(review.userName)]
            )}
          >
            {initials(review.userName)}
          </span>
          <div className="min-w-0">
            <p className="truncate text-sm font-bold text-ink">{review.userName}</p>
            <p className="text-xs text-muted">
              {review.restaurantName} · {review.orderCode} · {formatDateTime(review.createdAt)}
            </p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <Stars value={review.rating} size={14} />
          <span className="rounded-lg bg-ink px-2 py-0.5 text-xs font-extrabold text-white">
            {review.rating}/5
          </span>
        </div>
      </div>

      <p className="mt-3.5 whitespace-pre-line break-words rounded-2xl bg-cream/70 px-4 py-3.5 text-sm leading-relaxed text-ink-soft">
        {review.reviewText}
      </p>

      {review.imageIds.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-2">
          {review.imageIds.map((imageId) => (
            <a
              key={imageId}
              href={`/api/images/${imageId}`}
              target="_blank"
              rel="noreferrer"
              className="block h-20 w-20 overflow-hidden rounded-2xl border border-line bg-cream-dark"
              aria-label="Open review photo in a new tab"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={`/api/images/${imageId}`}
                alt={`Photo attached to ${review.userName}'s review`}
                loading="lazy"
                className="h-full w-full object-cover"
              />
            </a>
          ))}
        </div>
      )}

      {review.reports.length > 0 && (
        <div className="mt-4">
          <p className="text-xs font-bold uppercase tracking-[0.14em] text-muted">
            Reports ({review.reports.length})
          </p>
          <ul className="mt-2 space-y-2">
            {review.reports.map((report) => (
              <li
                key={report.reportId}
                className="rounded-xl border border-line bg-white px-3.5 py-2.5 text-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-bold text-ink">{report.reason}</span>
                  <span
                    className={cn(
                      "rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider",
                      REPORT_STATUS_TONES[report.status] ?? REPORT_STATUS_TONES.open
                    )}
                  >
                    {report.status}
                  </span>
                </div>
                {report.detail && (
                  <p className="mt-1 leading-relaxed text-ink-soft">&ldquo;{report.detail}&rdquo;</p>
                )}
                <p className="mt-1 text-[11px] text-muted">
                  Reported by {report.reporterName ?? "a customer"} · {formatDateTime(report.createdAt)}
                </p>
              </li>
            ))}
          </ul>
        </div>
      )}
    </>
  );
}

export default async function AdminPage() {
  const user = await getSessionUser();
  if (!user) redirect(`/login?next=${encodeURIComponent("/admin")}`);

  if (user.role !== "admin") {
    return (
      <div className="container-page py-12 sm:py-16">
        <div className="card mx-auto flex max-w-lg flex-col items-center px-6 py-12 text-center">
          <span className="flex h-16 w-16 items-center justify-center rounded-full bg-plum-soft text-plum">
            <ShieldCheckIcon size={30} />
          </span>
          <h1 className="mt-5 font-display text-3xl font-black tracking-tight text-ink">
            Moderators only
          </h1>
          <p className="mt-2 max-w-sm text-sm leading-relaxed text-ink-soft">
            This dashboard is for BiteBoard moderators. You&apos;re signed in as{" "}
            <span className="font-semibold text-ink">{user.email}</span>, which doesn&apos;t have
            moderation access.
          </p>
          <Link
            href="/"
            className="mt-6 inline-flex h-12 items-center gap-2 rounded-full bg-ink px-6 text-sm font-bold text-white transition-colors hover:bg-flame"
          >
            Back to BiteBoard
            <ArrowRightIcon size={16} />
          </Link>
        </div>
      </div>
    );
  }

  const [stats, queue, removed] = await Promise.all([
    getAdminStats(),
    getModerationQueue(),
    getRecentlyRemovedReviews(),
  ]);

  const primaryStats = [
    {
      label: "Open reports",
      value: String(stats.openReports),
      hint: "Awaiting a moderator decision",
      icon: <FlagIcon size={20} />,
      tone: stats.openReports > 0 ? "bg-danger text-white" : "bg-basil-soft text-basil",
      highlight: stats.openReports > 0,
    },
    {
      label: "Published reviews",
      value: String(stats.approvedReviews),
      hint: "Live and counted in ratings",
      icon: <StarIcon size={20} />,
      tone: "bg-[#fff4d6] text-[#8a5600]",
      highlight: false,
    },
    {
      label: "Removed reviews",
      value: String(stats.removedReviews),
      hint: "Hidden by moderation",
      icon: <TrashIcon size={20} />,
      tone: "bg-cream text-ink-soft",
      highlight: false,
    },
    {
      label: "Events tracked",
      value: String(stats.eventsTracked),
      hint: "Product analytics captured",
      icon: <SparklesIcon size={20} />,
      tone: "bg-plum-soft text-plum",
      highlight: false,
    },
  ];

  const secondaryStats = [
    { label: "Registered users", value: String(stats.totalUsers), icon: <UserIcon size={17} /> },
    { label: "Orders placed", value: String(stats.totalOrders), icon: <ReceiptIcon size={17} /> },
    { label: "Orders delivered", value: String(stats.completedOrders), icon: <CheckIcon size={17} /> },
    {
      label: "Order value (excl. cancelled)",
      value: formatINRCompact(stats.revenue),
      icon: <BanknoteIcon size={17} />,
    },
  ];

  return (
    <div className="container-page py-8 sm:py-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow">Trust &amp; safety</p>
          <h1 className="mt-2 font-display text-4xl font-black tracking-tight text-ink sm:text-5xl">
            Moderation dashboard
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-ink-soft">
            Review community reports, remove content that breaks the guidelines and restore
            anything removed by mistake. Ratings are recalculated automatically from published
            reviews only.
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-plum-soft px-3.5 py-2 text-xs font-bold text-plum">
          <ShieldCheckIcon size={15} />
          Signed in as {user.name}
        </span>
      </div>

      {/* Primary stats */}
      <div className="mt-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {primaryStats.map((s) => (
          <div
            key={s.label}
            className={cn(
              "card p-5",
              s.highlight && "border-danger/30 bg-gradient-to-br from-danger-soft to-white"
            )}
          >
            <span className={cn("flex h-11 w-11 items-center justify-center rounded-2xl", s.tone)}>
              {s.icon}
            </span>
            <p className="mt-4 font-display text-4xl font-black leading-none text-ink">{s.value}</p>
            <p className="mt-2 text-sm font-bold text-ink">{s.label}</p>
            <p className="mt-0.5 text-xs text-muted">{s.hint}</p>
          </div>
        ))}
      </div>

      {/* Secondary stats */}
      <dl className="mt-4 grid grid-cols-2 gap-4 lg:grid-cols-4">
        {secondaryStats.map((s) => (
          <div key={s.label} className="flex items-center gap-3 rounded-2xl border border-line bg-white px-4 py-3.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-cream text-ink-soft">
              {s.icon}
            </span>
            <div className="min-w-0">
              <dt className="truncate text-[11px] font-semibold text-muted">{s.label}</dt>
              <dd className="font-display text-xl font-black leading-tight text-ink">{s.value}</dd>
            </div>
          </div>
        ))}
      </dl>

      {/* Moderation queue */}
      <section className="mt-10" aria-labelledby="queue-heading">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 id="queue-heading" className="font-display text-3xl font-black tracking-tight text-ink">
              Reported reviews
            </h2>
            <p className="mt-1 text-sm text-ink-soft">
              Reviews with at least one open report. Removing a review hides it from the restaurant
              page and closes its reports.
            </p>
          </div>
          <span
            className={cn(
              "rounded-full px-3 py-1.5 text-xs font-bold",
              queue.length > 0 ? "bg-danger-soft text-danger" : "bg-basil-soft text-basil"
            )}
          >
            {queue.length} open {pluralize(queue.length, "case")}
          </span>
        </div>

        {queue.length === 0 ? (
          <div className="card mt-5 flex items-center gap-3.5 p-6">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-basil-soft text-basil">
              <CheckIcon size={20} />
            </span>
            <div>
              <p className="font-display text-xl font-bold tracking-tight text-ink">
                All clear — nothing to moderate
              </p>
              <p className="mt-0.5 text-sm text-ink-soft">
                There are no open reports right now. New reports from customers will show up here.
              </p>
            </div>
          </div>
        ) : (
          <ul className="mt-5 space-y-5">
            {queue.map((review) => {
              const openReports = review.reports.filter((r) => r.status === "open").length;
              return (
                <li key={review.reviewId} className="card overflow-hidden">
                  <div className="flex items-center justify-between gap-3 border-b border-line bg-cream/60 px-5 py-3">
                    <p className="flex items-center gap-2 text-xs font-bold text-danger">
                      <AlertIcon size={15} />
                      {openReports} open {pluralize(openReports, "report")}
                    </p>
                    <Link
                      href={`/restaurants/${review.restaurantSlug}#reviews`}
                      className="text-xs font-semibold text-ink-soft underline decoration-line-dark decoration-2 underline-offset-4 transition-colors hover:text-flame"
                    >
                      View on restaurant page
                    </Link>
                  </div>
                  <div className="p-5 sm:p-6">
                    <ReviewBody review={review} />
                    <div className="mt-5 flex flex-col gap-3 border-t border-dashed border-line pt-4 sm:flex-row sm:items-center sm:justify-between">
                      <p className="text-xs text-muted">
                        Remove hides the review and recalculates the rating. Dismiss keeps it live
                        and closes the reports.
                      </p>
                      <ModerationActions
                        reviewId={review.reviewId}
                        status="approved"
                        hasOpenReports={openReports > 0}
                      />
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* Removed reviews */}
      <section className="mt-12" aria-labelledby="removed-heading">
        <div>
          <h2 id="removed-heading" className="font-display text-3xl font-black tracking-tight text-ink">
            Removed reviews
          </h2>
          <p className="mt-1 text-sm text-ink-soft">
            Recently removed content. Restoring a review makes it public again and recalculates the
            restaurant&apos;s rating.
          </p>
        </div>

        {removed.length === 0 ? (
          <p className="mt-5 rounded-2xl border border-dashed border-line bg-white px-5 py-6 text-sm text-muted">
            No reviews have been removed yet.
          </p>
        ) : (
          <ul className="mt-5 space-y-5">
            {removed.map((review) => (
              <li key={review.reviewId} className="card border-danger/20 overflow-hidden">
                <div className="flex items-center justify-between gap-3 border-b border-line bg-danger-soft/60 px-5 py-3">
                  <p className="flex items-center gap-2 text-xs font-bold text-danger">
                    <TrashIcon size={15} />
                    Removed · hidden from {review.restaurantName}
                  </p>
                  <Link
                    href={`/restaurants/${review.restaurantSlug}#reviews`}
                    className="text-xs font-semibold text-ink-soft underline decoration-line-dark decoration-2 underline-offset-4 transition-colors hover:text-flame"
                  >
                    View restaurant page
                  </Link>
                </div>
                <div className="p-5 sm:p-6">
                  <ReviewBody review={review} />
                  <div className="mt-5 flex flex-col gap-3 border-t border-dashed border-line pt-4 sm:flex-row sm:items-center sm:justify-between">
                    <p className="text-xs text-muted">
                      Restoring puts the review back on {review.restaurantName}&apos;s page.
                    </p>
                    <ModerationActions
                      reviewId={review.reviewId}
                      status="removed"
                      hasOpenReports={false}
                    />
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
