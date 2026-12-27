import type { Metadata } from "next";
import Link from "next/link";
import { FilterSelect, HeroSearch, type HomeFilterParams } from "@/components/home/HomeControls";
import {
  ArrowRightIcon,
  BikeIcon,
  CheckIcon,
  PencilIcon,
  SearchIcon,
  ShieldCheckIcon,
  SparklesIcon,
  StarIcon,
  StoreIcon,
} from "@/components/Icons";
import { RestaurantCard } from "@/components/RestaurantCard";
import { Stars } from "@/components/Stars";
import { cn, formatINR, pluralize } from "@/lib/format";
import { getCuisines, getDiscoveryStats, getRestaurants } from "@/lib/queries";
import type { RestaurantSummary } from "@/lib/types";

export const metadata: Metadata = {
  title: { absolute: "BiteBoard — Discover food. Trust reviews. Order better." },
};

const SORT_OPTIONS = [
  { value: "recommended", label: "Sort: Recommended" },
  { value: "rating", label: "Sort: Highest rated" },
  { value: "delivery", label: "Sort: Fastest delivery" },
  { value: "price_low", label: "Sort: Price: low to high" },
  { value: "price_high", label: "Sort: Price: high to low" },
] as const;

const PRICE_OPTIONS = [
  { value: "", label: "Any price" },
  { value: "low", label: "Under ₹400 for two" },
  { value: "mid", label: "₹400 – ₹650 for two" },
  { value: "high", label: "₹650+ for two" },
] as const;

const HERO_CUISINES = ["Biryani", "Pizza", "South Indian", "Burgers", "Momos"];

function matchesPrice(r: RestaurantSummary, price: string): boolean {
  if (price === "low") return r.priceForTwo < 400;
  if (price === "mid") return r.priceForTwo >= 400 && r.priceForTwo <= 650;
  if (price === "high") return r.priceForTwo > 650;
  return true;
}

function discoverHref(base: HomeFilterParams, overrides: Partial<HomeFilterParams>): string {
  const next = { ...base, ...overrides };
  const usp = new URLSearchParams();
  if (next.q) usp.set("q", next.q);
  if (next.cuisine) usp.set("cuisine", next.cuisine);
  if (next.sort && next.sort !== "recommended") usp.set("sort", next.sort);
  if (next.price) usp.set("price", next.price);
  const qs = usp.toString();
  return qs ? `/?${qs}#discover` : "/#discover";
}

function firstParam(value: string | string[] | undefined): string {
  if (Array.isArray(value)) return value[0] ?? "";
  return value ?? "";
}

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const q = firstParam(sp.q).trim().slice(0, 80);
  const cuisine = firstParam(sp.cuisine).trim().slice(0, 40);
  const rawSort = firstParam(sp.sort);
  const sort = SORT_OPTIONS.some((o) => o.value === rawSort) ? rawSort : "recommended";
  const rawPrice = firstParam(sp.price);
  const price = PRICE_OPTIONS.some((o) => o.value === rawPrice) && rawPrice ? rawPrice : "";

  const [matching, cuisines, stats, topRatedList] = await Promise.all([
    getRestaurants({ q, cuisine, sort }),
    getCuisines(),
    getDiscoveryStats(),
    getRestaurants({ sort: "rating" }),
  ]);

  const restaurants = matching.filter((r) => matchesPrice(r, price));
  const hero = topRatedList[0] ?? null;
  const hasFilters = Boolean(q || cuisine || price || sort !== "recommended");
  const sortLabel =
    SORT_OPTIONS.find((o) => o.value === sort)?.label.replace("Sort: ", "").toLowerCase() ??
    "recommended";
  const params: HomeFilterParams = {
    q: q || undefined,
    cuisine: cuisine || undefined,
    sort,
    price: price || undefined,
  };

  return (
    <>
      {/* ---------------------------------------------------------------- Hero */}
      <section className="relative overflow-hidden">
        <div aria-hidden className="pointer-events-none absolute inset-0">
          <div className="absolute -right-24 -top-32 h-[420px] w-[420px] rounded-full bg-flame/10 blur-3xl" />
          <div className="absolute left-1/4 top-24 h-72 w-72 rounded-full bg-ember/25 blur-3xl" />
          <div className="bg-dots absolute inset-0 opacity-50 [mask-image:linear-gradient(to_bottom,black,transparent_75%)]" />
        </div>

        <div className="container-page relative pb-10 pt-12 sm:pt-16 lg:pb-16 lg:pt-20">
          <div className="grid items-center gap-12 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <span className="inline-flex items-center gap-2 rounded-full border border-line bg-white/85 px-3.5 py-1.5 text-xs font-semibold text-ink-soft backdrop-blur">
                <ShieldCheckIcon size={15} className="text-flame" />
                Every review is tied to a real, delivered order
              </span>

              <h1 className="mt-5 font-display text-[42px] font-black leading-[1.04] tracking-tight text-ink sm:text-6xl lg:text-[68px]">
                Don&apos;t just order food.
                <br />
                <span className="relative inline-block text-flame">
                  Know what you&apos;re ordering.
                  <svg
                    aria-hidden
                    viewBox="0 0 420 14"
                    preserveAspectRatio="none"
                    className="absolute -bottom-2 left-0 h-3 w-full text-ember"
                  >
                    <path
                      d="M4 9 C 90 2, 180 12, 260 6 S 390 3, 416 8"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="5"
                      strokeLinecap="round"
                    />
                  </svg>
                </span>
              </h1>

              <p className="mt-6 max-w-xl text-base leading-relaxed text-ink-soft sm:text-lg">
                BiteBoard brings restaurant discovery, honest reviews from verified orders and easy
                ordering into one place — so every meal starts with confidence, not guesswork.
              </p>

              <div className="mt-7 max-w-xl">
                <HeroSearch initialQuery={q} params={params} />
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-2 text-sm">
                <span className="text-muted">Popular right now:</span>
                {HERO_CUISINES.map((c) => (
                  <Link
                    key={c}
                    href={discoverHref(params, { cuisine: c, q: undefined })}
                    className="rounded-full border border-line bg-white/80 px-3 py-1 text-[13px] font-semibold text-ink-soft transition-colors hover:border-flame hover:text-flame"
                  >
                    {c}
                  </Link>
                ))}
              </div>

              <dl className="mt-9 flex flex-wrap gap-x-10 gap-y-5">
                <div>
                  <dt className="text-[11px] font-bold uppercase tracking-[0.14em] text-muted">
                    Hand-picked restaurants
                  </dt>
                  <dd className="mt-1 font-display text-3xl font-black text-ink">
                    {stats.restaurantCount}
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] font-bold uppercase tracking-[0.14em] text-muted">
                    Verified reviews
                  </dt>
                  <dd className="mt-1 font-display text-3xl font-black text-ink">
                    {stats.reviewCount}
                    <span className="text-flame">+</span>
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] font-bold uppercase tracking-[0.14em] text-muted">
                    Launch city
                  </dt>
                  <dd className="mt-1 font-display text-3xl font-black text-ink">Bengaluru</dd>
                </div>
              </dl>
            </div>

            {/* Hero collage */}
            {hero && (
              <div className="hidden lg:col-span-5 lg:block">
                <div className="relative mx-auto h-[470px] w-full max-w-[420px]">
                  <div className="absolute right-0 top-2 h-[330px] w-[290px] rotate-2 overflow-hidden rounded-[2.5rem] border-[5px] border-white bg-cream-dark shadow-[var(--shadow-pop)]">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={hero.coverUrl}
                      alt={`${hero.name} — ${hero.cuisine}`}
                      className="h-full w-full object-cover"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/10 to-transparent" />
                    <div className="absolute inset-x-4 bottom-4 text-white">
                      <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-white/80">
                        Top rated on BiteBoard
                      </p>
                      <p className="mt-1 font-display text-[26px] font-black leading-tight">
                        {hero.name}
                      </p>
                      <div className="mt-1.5 flex items-center gap-2 text-sm">
                        <span className="inline-flex items-center gap-1 rounded-full bg-white px-2 py-0.5 text-xs font-extrabold text-ink">
                          <StarIcon size={12} className="text-gold" />
                          {hero.averageRating.toFixed(1)}
                        </span>
                        <span className="text-white/85">
                          {hero.totalReviews} {pluralize(hero.totalReviews, "review")}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="absolute left-0 top-6 -rotate-3 rounded-2xl bg-ink px-4 py-3 text-white shadow-[var(--shadow-pop)]">
                    <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-white/55">
                      Order tracking
                    </p>
                    <p className="mt-1 flex items-center gap-2 text-[13px] font-bold">
                      <span className="h-2 w-2 rounded-full bg-emerald-400" />
                      Delivered · review unlocked
                    </p>
                  </div>

                  <div className="animate-fade-up absolute bottom-6 left-0 w-[290px] -rotate-2 rounded-3xl border border-line bg-white p-4 shadow-[var(--shadow-pop)] [animation-delay:150ms]">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-basil-soft px-2.5 py-1 text-[11px] font-bold text-basil">
                        <ShieldCheckIcon size={13} />
                        Verified purchase
                      </span>
                      <Stars value={5} size={13} />
                    </div>
                    <p className="mt-3 text-[13px] leading-relaxed text-ink-soft">
                      &ldquo;The ghee podi dosa reached me still crisp, which is rare for delivery.
                      Filter coffee in a leak-proof tumbler was a thoughtful touch.&rdquo;
                    </p>
                    <p className="mt-3 text-xs font-semibold text-muted">
                      Priya S. · Dosa Diaries
                    </p>
                  </div>

                  <div className="absolute bottom-0 right-0 rotate-3 rounded-full bg-flame px-4 py-2 text-sm font-bold text-white shadow-[var(--shadow-float)]">
                    See the full 1–5 ★ breakdown
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* ------------------------------------------------------------ Discovery */}
      <section id="discover" className="container-page scroll-mt-24 pb-4 pt-6">
        <div className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="eyebrow">Discover</p>
            <h2 className="mt-2 font-display text-3xl font-black tracking-tight text-ink sm:text-4xl">
              {q ? (
                <>Results for &ldquo;{q}&rdquo;</>
              ) : cuisine ? (
                <>{cuisine} places in Bengaluru</>
              ) : (
                <>Places worth ordering from</>
              )}
            </h2>
            <p className="mt-2 text-sm text-ink-soft">
              {restaurants.length} {pluralize(restaurants.length, "restaurant")} · sorted by{" "}
              {sortLabel}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <FilterSelect
              name="sort"
              value={sort}
              options={SORT_OPTIONS}
              params={params}
              ariaLabel="Sort restaurants"
            />
            <FilterSelect
              name="price"
              value={price}
              options={PRICE_OPTIONS}
              params={params}
              ariaLabel="Filter by price for two"
            />
          </div>
        </div>

        {/* Cuisine chips */}
        <div className="no-scrollbar -mx-4 mt-6 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">
          <Link
            href={discoverHref(params, { cuisine: undefined })}
            className={cn(
              "shrink-0 rounded-full border px-4 py-2 text-sm font-semibold transition-colors",
              !cuisine
                ? "border-ink bg-ink text-white"
                : "border-line bg-white text-ink-soft hover:border-flame hover:text-flame"
            )}
          >
            All
          </Link>
          {cuisines.map((c) => {
            const active = cuisine.toLowerCase() === c.toLowerCase();
            return (
              <Link
                key={c}
                href={discoverHref(params, { cuisine: active ? undefined : c })}
                className={cn(
                  "shrink-0 rounded-full border px-4 py-2 text-sm font-semibold transition-colors",
                  active
                    ? "border-flame bg-flame text-white"
                    : "border-line bg-white text-ink-soft hover:border-flame hover:text-flame"
                )}
              >
                {c}
              </Link>
            );
          })}
        </div>

        {/* Results */}
        {restaurants.length === 0 ? (
          <div className="card mt-8 flex flex-col items-center px-6 py-16 text-center">
            <span className="flex h-16 w-16 items-center justify-center rounded-full bg-flame-soft text-flame">
              <SearchIcon size={28} />
            </span>
            <h3 className="mt-5 font-display text-2xl font-bold tracking-tight">
              No restaurants match those filters
            </h3>
            <p className="mt-2 max-w-md text-sm leading-relaxed text-ink-soft">
              We couldn&apos;t find anything for{" "}
              {q ? (
                <>
                  <span className="font-semibold text-ink">&ldquo;{q}&rdquo;</span>
                  {cuisine ? " in " : ""}
                </>
              ) : null}
              {cuisine ? <span className="font-semibold text-ink">{cuisine}</span> : null}
              {!q && !cuisine ? "this combination of filters" : ""}. Try a different dish, cuisine or
              price range.
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <Link
                href="/#discover"
                className="inline-flex h-11 items-center rounded-full bg-flame px-5 text-sm font-bold text-white transition-colors hover:bg-flame-dark"
              >
                Clear all filters
              </Link>
              {q && (
                <Link
                  href={discoverHref(params, { q: undefined })}
                  className="inline-flex h-11 items-center rounded-full border border-line bg-white px-5 text-sm font-semibold text-ink transition-colors hover:border-flame"
                >
                  Search everywhere for &ldquo;{q}&rdquo;
                </Link>
              )}
            </div>
          </div>
        ) : (
          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {restaurants.map((r, index) => (
              <RestaurantCard key={r.restaurantId} restaurant={r} index={index} />
            ))}
          </div>
        )}

        {hasFilters && restaurants.length > 0 && (
          <p className="mt-6 text-center text-sm text-muted">
            Showing filtered results ·{" "}
            <Link href="/#discover" className="link-underline font-semibold text-ink-soft">
              Clear filters
            </Link>
          </p>
        )}
      </section>

      {/* --------------------------------------------------------- Value props */}
      <section className="container-page pt-16 sm:pt-20">
        <div className="max-w-2xl">
          <p className="eyebrow">Why BiteBoard</p>
          <h2 className="mt-2 font-display text-3xl font-black tracking-tight text-ink sm:text-4xl">
            A rating is a number. <span className="text-flame">Context is everything.</span>
          </h2>
          <p className="mt-3 text-[15px] leading-relaxed text-ink-soft">
            A 4-star average can hide a lot — inconsistent packaging, shrinking portions, or a
            delivery that never shows up hot. BiteBoard is built around the details that actually
            help you decide.
          </p>
        </div>

        <div className="mt-9 grid gap-5 md:grid-cols-3">
          <article className="card p-6">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-flame-soft text-flame">
              <StarIcon size={22} />
            </span>
            <h3 className="mt-5 font-display text-xl font-bold tracking-tight">
              Ratings you can open up
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-ink-soft">
              Every restaurant page shows the complete 1–5 star breakdown and the reviews behind
              it. Sort by newest, highest or lowest rated to see both the praise and the problems.
            </p>
            <div className="mt-5 space-y-1.5" aria-hidden>
              {[
                { star: 5, width: "62%" },
                { star: 4, width: "24%" },
                { star: 3, width: "9%" },
                { star: 2, width: "5%" },
              ].map((row) => (
                <div key={row.star} className="flex items-center gap-2 text-[11px] font-semibold text-muted">
                  <span className="w-3">{row.star}</span>
                  <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-cream-dark">
                    <span className="block h-full rounded-full bg-gold" style={{ width: row.width }} />
                  </span>
                </div>
              ))}
            </div>
          </article>

          <article className="card p-6">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-basil-soft text-basil">
              <ShieldCheckIcon size={24} />
            </span>
            <h3 className="mt-5 font-display text-xl font-bold tracking-tight">
              Reviews tied to real orders
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-ink-soft">
              You can only review an order once it has been delivered, and only once. That&apos;s
              why every review carries a verified-purchase badge — and why ratings stay honest.
            </p>
            <ul className="mt-5 space-y-2 text-sm text-ink-soft">
              {["One review per delivered order", "Rate from 1 to 5 stars", "Add photos, edit or delete anytime"].map(
                (line) => (
                  <li key={line} className="flex items-start gap-2">
                    <CheckIcon size={16} className="mt-0.5 shrink-0 text-basil" />
                    {line}
                  </li>
                )
              )}
            </ul>
          </article>

          <article className="card p-6">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-plum-soft text-plum">
              <BikeIcon size={24} />
            </span>
            <h3 className="mt-5 font-display text-xl font-bold tracking-tight">
              From craving to doorstep
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-ink-soft">
              Browse full menus with prices and availability, build your cart, check out in seconds
              and track your order. Once it arrives, tell everyone how it went.
            </p>
            <div className="mt-5 flex flex-wrap gap-2">
              {["Live menu prices", "Clear order summary", "Simple checkout", "Order history"].map((chip) => (
                <span
                  key={chip}
                  className="rounded-full bg-cream px-3 py-1.5 text-xs font-semibold text-ink-soft"
                >
                  {chip}
                </span>
              ))}
            </div>
          </article>
        </div>
      </section>

      {/* ------------------------------------------------------- How it works */}
      <section className="container-page pt-16 sm:pt-20">
        <div className="overflow-hidden rounded-[2rem] bg-ink text-white">
          <div className="grid gap-10 p-8 sm:p-12 lg:grid-cols-12 lg:items-center">
            <div className="lg:col-span-5">
              <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-ember">
                How BiteBoard works
              </p>
              <h2 className="mt-3 font-display text-3xl font-black leading-tight tracking-tight sm:text-4xl">
                Order. Receive.{" "}
                <span className="text-ember">Tell it like it is.</span>
              </h2>
              <p className="mt-4 max-w-md text-[15px] leading-relaxed text-white/70">
                Your review is the last step of every order — and the first thing the next hungry
                person reads. Here&apos;s the loop that keeps BiteBoard honest.
              </p>
              <div className="mt-7 flex flex-wrap gap-3">
                <Link
                  href="/#discover"
                  className="inline-flex h-12 items-center gap-2 rounded-full bg-flame px-6 text-sm font-bold text-white transition-colors hover:bg-flame-dark"
                >
                  Find something to eat
                  <ArrowRightIcon size={18} />
                </Link>
                <Link
                  href="/orders"
                  className="inline-flex h-12 items-center gap-2 rounded-full border border-white/20 px-6 text-sm font-semibold text-white transition-colors hover:border-white/50"
                >
                  My orders
                </Link>
              </div>
            </div>

            <ol className="grid gap-4 sm:grid-cols-2 lg:col-span-7">
              {[
                {
                  icon: <StoreIcon size={22} />,
                  step: "01",
                  title: "Check before you choose",
                  text: "Open a restaurant page, study the rating breakdown and read what verified customers actually said.",
                },
                {
                  icon: <BikeIcon size={22} />,
                  step: "02",
                  title: "Order in a few taps",
                  text: "Pick your dishes, review the bill, add your address and pay on delivery or by card.",
                },
                {
                  icon: <PencilIcon size={22} />,
                  step: "03",
                  title: "Review once it arrives",
                  text: "After delivery, rate your order out of 5, write what stood out and attach photos if you like.",
                },
                {
                  icon: <SparklesIcon size={22} />,
                  step: "04",
                  title: "Help the next diner",
                  text: "Your review updates the restaurant's rating instantly — and becomes part of the breakdown others read.",
                },
              ].map((s) => (
                <li
                  key={s.step}
                  className="rounded-3xl border border-white/10 bg-white/[0.06] p-5 transition-colors hover:border-ember/50"
                >
                  <div className="flex items-center justify-between">
                    <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white/10 text-ember">
                      {s.icon}
                    </span>
                    <span className="font-display text-sm font-bold text-white/35">{s.step}</span>
                  </div>
                  <h3 className="mt-4 font-display text-lg font-bold leading-snug">{s.title}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-white/65">{s.text}</p>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </section>

      {/* ------------------------------------------------------------ Final CTA */}
      <section className="container-page pt-14">
        <div className="flex flex-col items-start justify-between gap-6 rounded-[2rem] border border-line bg-gradient-to-br from-flame-soft via-white to-cream p-8 sm:flex-row sm:items-center sm:p-10">
          <div>
            <h2 className="font-display text-2xl font-black tracking-tight sm:text-3xl">
              New here? Start with the highest-rated places in town.
            </h2>
            <p className="mt-2 max-w-xl text-sm leading-relaxed text-ink-soft">
              {hero
                ? `${hero.name} currently leads with ${hero.averageRating.toFixed(1)} ★ from ${hero.totalReviews} verified ${pluralize(hero.totalReviews, "review")}. Or see what reviewers say about the rest — from ${formatINR(350)} for two.`
                : "Browse every restaurant on BiteBoard and see what verified reviewers say."}
            </p>
          </div>
          <div className="flex shrink-0 flex-wrap gap-3">
            {hero && (
              <Link
                href={`/restaurants/${hero.slug}`}
                className="inline-flex h-12 items-center gap-2 rounded-full bg-ink px-6 text-sm font-bold text-white transition-colors hover:bg-flame"
              >
                View {hero.name}
                <ArrowRightIcon size={18} />
              </Link>
            )}
            <Link
              href="/signup"
              className="inline-flex h-12 items-center rounded-full border border-ink/15 bg-white px-6 text-sm font-semibold text-ink transition-colors hover:border-flame"
            >
              Create an account
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
