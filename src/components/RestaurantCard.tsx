import Link from "next/link";
import { formatINR, pluralize } from "@/lib/format";
import type { RestaurantSummary } from "@/lib/types";
import { BikeIcon, MapPinIcon, StarIcon } from "./Icons";

function ratingBlurb(restaurant: RestaurantSummary): string {
  if (restaurant.totalReviews === 0) return "Be the first to review";
  const { averageRating, totalReviews } = restaurant;
  const tone =
    averageRating >= 4.3 ? "Loved by reviewers" : averageRating >= 3.8 ? "Well rated" : "Mixed reviews";
  return `${totalReviews} ${pluralize(totalReviews, "review")} · ${tone}`;
}

/** Card used across discovery for every restaurant. */
export function RestaurantCard({
  restaurant: r,
  index = 0,
}: {
  restaurant: RestaurantSummary;
  index?: number;
}) {
  return (
    <Link
      href={`/restaurants/${r.slug}`}
      className="group animate-fade-up relative flex flex-col overflow-hidden rounded-[26px] border border-line bg-white shadow-[var(--shadow-card)] transition-all duration-300 hover:-translate-y-1 hover:shadow-[var(--shadow-pop)]"
      style={{ animationDelay: `${Math.min(index, 8) * 45}ms` }}
    >
      <div className="relative aspect-[16/10] overflow-hidden bg-cream-dark">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={r.imageUrl}
          alt={`${r.name} — ${r.cuisine}`}
          loading="lazy"
          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent" />

        {r.isFeatured && r.isAvailable && (
          <span className="absolute left-3 top-3 rounded-full bg-ink/85 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-white backdrop-blur">
            Featured
          </span>
        )}
        {r.totalReviews === 0 && r.isAvailable && (
          <span className="absolute left-3 top-3 rounded-full bg-white px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-flame-dark shadow">
            New
          </span>
        )}

        {!r.isAvailable && (
          <div className="absolute inset-0 flex items-center justify-center bg-ink/55 backdrop-blur-[1px]">
            <span className="rounded-full bg-white px-4 py-1.5 text-sm font-bold text-ink">
              Currently closed
            </span>
          </div>
        )}

        <div className="absolute bottom-3 left-3 flex items-center gap-1.5 rounded-full bg-flame px-2.5 py-1 text-xs font-bold text-white shadow">
          <BikeIcon size={14} />
          {r.deliveryTimeMin} min
        </div>
        <div className="absolute bottom-3 right-3 rounded-full bg-white/95 px-2.5 py-1 text-xs font-bold text-basil shadow">
          {r.deliveryFee === 0 ? "Free delivery" : `${formatINR(r.deliveryFee)} delivery`}
        </div>
      </div>

      <div className="flex flex-1 flex-col p-4 sm:p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="truncate font-display text-[21px] font-bold leading-tight tracking-tight text-ink">
              {r.name}
            </h3>
            <p className="mt-1 truncate text-[13px] text-ink-soft">{r.cuisine}</p>
          </div>
          {r.totalReviews > 0 ? (
            <div className="flex shrink-0 items-center gap-1 rounded-xl bg-basil px-2.5 py-1.5 text-white">
              <StarIcon size={13} />
              <span className="text-sm font-extrabold leading-none">{r.averageRating.toFixed(1)}</span>
            </div>
          ) : (
            <span className="shrink-0 rounded-xl border border-dashed border-line-dark px-2.5 py-1.5 text-xs font-semibold text-muted">
              New
            </span>
          )}
        </div>

        <p className="mt-2.5 line-clamp-2 text-[13px] leading-relaxed text-muted">{r.description}</p>

        <div className="mt-auto flex items-center justify-between gap-2 border-t border-dashed border-line pt-3.5 text-[13px] text-ink-soft">
          <span className="inline-flex min-w-0 items-center gap-1">
            <MapPinIcon size={14} className="shrink-0 text-muted" />
            <span className="truncate">{r.area}</span>
          </span>
          <span className="shrink-0 font-semibold">
            {formatINR(r.priceForTwo)} <span className="font-normal text-muted">for two</span>
          </span>
        </div>

        <p
          className={
            r.totalReviews === 0
              ? "mt-2.5 text-xs font-semibold text-flame-dark"
              : "mt-2.5 text-xs text-muted"
          }
        >
          {ratingBlurb(r)}
        </p>
      </div>
    </Link>
  );
}
