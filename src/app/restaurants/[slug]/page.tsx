import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  AlertIcon,
  BikeIcon,
  CardIcon,
  ChevronRightIcon,
  ClockIcon,
  MapPinIcon,
  ShieldCheckIcon,
  SparklesIcon,
  StarIcon,
  TagIcon,
} from "@/components/Icons";
import { RestaurantCard } from "@/components/RestaurantCard";
import { RestaurantCartBar, RestaurantCartPanel } from "@/components/restaurant/RestaurantCart";
import { RestaurantMenu } from "@/components/restaurant/RestaurantMenu";
import { ReviewsSection } from "@/components/reviews/ReviewsSection";
import { Stars } from "@/components/Stars";
import { TrackView } from "@/components/TrackView";
import { getSessionUser } from "@/lib/auth";
import { formatINR, pluralize } from "@/lib/format";
import {
  getEligibleOrdersForRestaurant,
  getMenuItems,
  getRestaurantBySlug,
  getRestaurantReviews,
  getRestaurants,
} from "@/lib/queries";

type PageProps = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const restaurant = await getRestaurantBySlug(slug);
  if (!restaurant) return { title: "Restaurant not found" };

  const ratingLine =
    restaurant.totalReviews > 0
      ? `${restaurant.averageRating.toFixed(1)}★ from ${restaurant.totalReviews} verified ${pluralize(restaurant.totalReviews, "review")}.`
      : "Be the first to review it.";
  const description = `${restaurant.cuisine} in ${restaurant.area}, Bengaluru. ${ratingLine} ${restaurant.description}`;

  return {
    title: restaurant.name,
    description,
    openGraph: {
      title: `${restaurant.name} · BiteBoard`,
      description,
      images: [{ url: restaurant.coverUrl, alt: `${restaurant.name} — ${restaurant.cuisine}` }],
    },
  };
}

export default async function RestaurantPage({ params }: PageProps) {
  const { slug } = await params;
  const restaurant = await getRestaurantBySlug(slug);
  if (!restaurant) notFound();

  const user = await getSessionUser();
  const [items, reviews, eligibleOrders, allByRating] = await Promise.all([
    getMenuItems(restaurant.restaurantId),
    getRestaurantReviews(restaurant.restaurantId, user?.userId ?? null),
    user
      ? getEligibleOrdersForRestaurant(user.userId, restaurant.restaurantId)
      : Promise.resolve([]),
    getRestaurants({ sort: "rating" }),
  ]);

  const similar = allByRating
    .filter((r) => r.restaurantId !== restaurant.restaurantId && r.isAvailable)
    .slice(0, 3);

  const loginHref = `/login?next=${encodeURIComponent(`/restaurants/${restaurant.slug}`)}`;
  const totalMenuItemCount = items.length;

  return (
    <>
      <TrackView
        event="restaurant_viewed"
        properties={{
          restaurantId: restaurant.restaurantId,
          restaurantName: restaurant.name,
          slug: restaurant.slug,
          cuisine: restaurant.cuisine,
          averageRating: restaurant.averageRating,
          totalReviews: restaurant.totalReviews,
        }}
      />

      <div className="container-page pt-6">
        {/* Breadcrumb */}
        <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-[13px] text-muted">
          <Link href="/" className="font-semibold transition-colors hover:text-flame">
            Discover
          </Link>
          <ChevronRightIcon size={14} />
          <span>{restaurant.cuisine.split(",")[0].trim()}</span>
          <ChevronRightIcon size={14} />
          <span className="truncate font-semibold text-ink-soft" aria-current="page">
            {restaurant.name}
          </span>
        </nav>

        {/* Hero */}
        <section className="relative mt-4 overflow-hidden rounded-[2rem] bg-ink text-white shadow-[var(--shadow-pop)]">
          <div className="absolute inset-0">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={restaurant.coverUrl}
              alt={`${restaurant.name} — ${restaurant.cuisine}`}
              className="h-full w-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-ink via-ink/70 to-ink/20" />
            <div className="absolute inset-0 bg-gradient-to-r from-ink/70 via-transparent to-transparent" />
          </div>

          <div className="relative flex min-h-[380px] flex-col justify-end p-6 sm:min-h-[420px] sm:p-10">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-white/15 px-3 py-1 text-xs font-bold uppercase tracking-wider text-white backdrop-blur">
                {restaurant.cuisine}
              </span>
              {restaurant.isFeatured && (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-bold text-white backdrop-blur">
                  <SparklesIcon size={13} className="text-ember" />
                  Featured
                </span>
              )}
              {!restaurant.isAvailable && (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-danger px-3 py-1 text-xs font-bold text-white">
                  <AlertIcon size={13} />
                  Currently closed
                </span>
              )}
              {restaurant.isAvailable && (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-basil px-3 py-1 text-xs font-bold text-white">
                  <span className="h-1.5 w-1.5 rounded-full bg-white" />
                  Accepting orders
                </span>
              )}
            </div>

            <h1 className="mt-4 max-w-3xl font-display text-4xl font-black leading-[1.05] tracking-tight sm:text-5xl lg:text-[60px]">
              {restaurant.name}
            </h1>
            <p className="mt-3 max-w-2xl text-[15px] leading-relaxed text-white/75 sm:text-base">
              {restaurant.description}
            </p>

            <div className="mt-6 flex flex-wrap items-stretch gap-2.5 text-sm">
              {restaurant.totalReviews > 0 ? (
                <a
                  href="#reviews"
                  className="flex items-center gap-2.5 rounded-2xl bg-white px-3.5 py-2.5 text-ink shadow-lg transition-transform hover:-translate-y-0.5"
                >
                  <span className="font-display text-xl font-black leading-none">
                    {restaurant.averageRating.toFixed(1)}
                  </span>
                  <span>
                    <Stars value={restaurant.averageRating} size={13} />
                    <span className="mt-0.5 block text-[11px] font-semibold text-muted">
                      {restaurant.totalReviews} {pluralize(restaurant.totalReviews, "review")}
                    </span>
                  </span>
                </a>
              ) : (
                <a
                  href="#reviews"
                  className="flex items-center gap-2 rounded-2xl bg-white px-3.5 py-2.5 text-ink shadow-lg transition-transform hover:-translate-y-0.5"
                >
                  <StarIcon size={18} className="text-gold" />
                  <span className="text-[13px] font-bold">New · Be the first to review</span>
                </a>
              )}

              <span className="flex items-center gap-2 rounded-2xl bg-white/10 px-3.5 py-2.5 backdrop-blur">
                <ClockIcon size={17} className="text-ember" />
                <span>
                  <span className="block text-[11px] font-semibold uppercase tracking-wider text-white/60">
                    Delivery
                  </span>
                  <span className="block text-[13px] font-bold">
                    {restaurant.deliveryTimeMin}–{restaurant.deliveryTimeMin + 10} min
                  </span>
                </span>
              </span>

              <span className="flex items-center gap-2 rounded-2xl bg-white/10 px-3.5 py-2.5 backdrop-blur">
                <BikeIcon size={17} className="text-ember" />
                <span>
                  <span className="block text-[11px] font-semibold uppercase tracking-wider text-white/60">
                    Delivery fee
                  </span>
                  <span className="block text-[13px] font-bold">
                    {restaurant.deliveryFee === 0 ? "Free" : formatINR(restaurant.deliveryFee)}
                  </span>
                </span>
              </span>

              <span className="flex items-center gap-2 rounded-2xl bg-white/10 px-3.5 py-2.5 backdrop-blur">
                <TagIcon size={17} className="text-ember" />
                <span>
                  <span className="block text-[11px] font-semibold uppercase tracking-wider text-white/60">
                    Price for two
                  </span>
                  <span className="block text-[13px] font-bold">{formatINR(restaurant.priceForTwo)}</span>
                </span>
              </span>

              <span className="flex items-center gap-2 rounded-2xl bg-white/10 px-3.5 py-2.5 backdrop-blur">
                <MapPinIcon size={17} className="text-ember" />
                <span>
                  <span className="block text-[11px] font-semibold uppercase tracking-wider text-white/60">
                    Area
                  </span>
                  <span className="block text-[13px] font-bold">{restaurant.area}</span>
                </span>
              </span>
            </div>
          </div>
        </section>

        {!restaurant.isAvailable && (
          <div
            role="status"
            className="mt-5 flex items-start gap-3 rounded-2xl border border-danger/25 bg-danger-soft px-4 py-3.5 text-sm text-danger"
          >
            <AlertIcon size={19} className="mt-0.5 shrink-0" />
            <p className="leading-relaxed">
              <strong className="font-bold">{restaurant.name} is currently closed</strong> and isn&apos;t
              accepting orders right now. You can still browse the menu and read reviews — check
              back soon to place an order.
            </p>
          </div>
        )}

        {/* Menu + sidebar */}
        <div className="mt-8 grid items-start gap-8 lg:grid-cols-12 lg:gap-10">
          <section id="menu" aria-labelledby="menu-heading" className="scroll-mt-24 lg:col-span-8">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <p className="eyebrow">Menu</p>
                <h2
                  id="menu-heading"
                  className="mt-2 font-display text-3xl font-black tracking-tight text-ink sm:text-4xl"
                >
                  What&apos;s on the menu
                </h2>
                <p className="mt-2 text-sm text-ink-soft">
                  {totalMenuItemCount} {pluralize(totalMenuItemCount, "item")} · prices in INR · 5%
                  GST and delivery are calculated at checkout.
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-basil-soft px-3 py-1.5 text-xs font-bold text-basil">
                <ShieldCheckIcon size={14} />
                Live prices
              </span>
            </div>

            <div className="mt-5">
              <RestaurantMenu
                restaurant={{
                  restaurantId: restaurant.restaurantId,
                  name: restaurant.name,
                  slug: restaurant.slug,
                  deliveryFee: restaurant.deliveryFee,
                  isAvailable: restaurant.isAvailable,
                }}
                items={items}
              />
            </div>
          </section>

          <aside className="space-y-5 lg:sticky lg:top-24 lg:col-span-4">
            <RestaurantCartPanel restaurantId={restaurant.restaurantId} />

            <div className="rounded-3xl border border-line bg-white p-5 shadow-[var(--shadow-card)]">
              <p className="eyebrow">Good to know</p>
              <h3 className="mt-1.5 font-display text-xl font-bold tracking-tight text-ink">
                Delivery details
              </h3>
              <ul className="mt-4 space-y-3.5 text-sm">
                <li className="flex gap-3">
                  <MapPinIcon size={18} className="mt-0.5 shrink-0 text-flame" />
                  <span>
                    <span className="block font-semibold text-ink">{restaurant.address}</span>
                    <span className="text-xs text-muted">
                      {restaurant.area}, {restaurant.city}
                    </span>
                  </span>
                </li>
                <li className="flex gap-3">
                  <ClockIcon size={18} className="mt-0.5 shrink-0 text-flame" />
                  <span>
                    <span className="block font-semibold text-ink">
                      {restaurant.deliveryTimeMin}–{restaurant.deliveryTimeMin + 10} min
                    </span>
                    <span className="text-xs text-muted">Typical delivery time</span>
                  </span>
                </li>
                <li className="flex gap-3">
                  <BikeIcon size={18} className="mt-0.5 shrink-0 text-flame" />
                  <span>
                    <span className="block font-semibold text-ink">
                      {restaurant.deliveryFee === 0
                        ? "Free delivery"
                        : `${formatINR(restaurant.deliveryFee)} delivery fee`}
                    </span>
                    <span className="text-xs text-muted">Added at checkout</span>
                  </span>
                </li>
                <li className="flex gap-3">
                  <CardIcon size={18} className="mt-0.5 shrink-0 text-flame" />
                  <span>
                    <span className="block font-semibold text-ink">Pay on delivery or by card</span>
                    <span className="text-xs text-muted">
                      Card payments are simulated in this demo
                    </span>
                  </span>
                </li>
              </ul>
              <div className="mt-5 rounded-2xl bg-cream px-4 py-3 text-xs leading-relaxed text-ink-soft">
                <span className="font-bold text-ink">Reviews are earned, not bought.</span> Only
                customers with a delivered order from {restaurant.name} can review it — so what
                you read under Reviews comes from real orders.
              </div>
            </div>
          </aside>
        </div>
      </div>

      {/* Reviews */}
      <ReviewsSection
        restaurantId={restaurant.restaurantId}
        restaurantSlug={restaurant.slug}
        restaurantName={restaurant.name}
        reviews={reviews}
        viewerId={user?.userId ?? null}
        eligibleOrders={eligibleOrders}
        loginHref={loginHref}
      />

      {/* More places */}
      {similar.length > 0 && (
        <section className="container-page pt-16">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="eyebrow">Still hungry?</p>
              <h2 className="mt-2 font-display text-3xl font-black tracking-tight text-ink sm:text-4xl">
                Other places people love
              </h2>
            </div>
            <Link
              href="/#discover"
              className="inline-flex h-11 items-center rounded-full border border-line bg-white px-5 text-sm font-semibold text-ink transition-colors hover:border-flame hover:text-flame"
            >
              See all restaurants
            </Link>
          </div>
          <div className="mt-7 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {similar.map((r, index) => (
              <RestaurantCard key={r.restaurantId} restaurant={r} index={index} />
            ))}
          </div>
        </section>
      )}

      {/* Space so the mobile cart bar never covers the footer */}
      <div className="h-20 lg:hidden" aria-hidden />
      <RestaurantCartBar restaurantId={restaurant.restaurantId} />
    </>
  );
}
