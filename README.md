# BiteBoard

**Don't just order food. Know what you're ordering.**

BiteBoard is a food discovery, verified-review and ordering web app for Bengaluru. It brings restaurant discovery, editorial-grade review browsing and a full delivery checkout into one product — where **every review is tied to a real, delivered order**.

- **Live app:** _see the deployment link at the top of the repository / final hand-off_
- **Repository:** <https://github.com/khalid-3705/Biteboard>

---

## Table of contents

1. [What's inside](#whats-inside)
2. [Demo accounts & quick tour](#demo-accounts--quick-tour)
3. [Tech stack](#tech-stack)
4. [Run it locally](#run-it-locally)
5. [Environment variables](#environment-variables)
6. [Product rules & edge cases](#product-rules--edge-cases)
7. [Analytics events](#analytics-events)
8. [Architecture](#architecture)
9. [Database schema](#database-schema)
10. [Scripts](#scripts)
11. [Deployment](#deployment)
12. [Verification](#verification)
13. [Decisions, assumptions & limitations](#decisions-assumptions--limitations)

---

## What's inside

### Discover
- Curated Bengaluru home page with hero search, cuisine chips, sort (recommended, highest rated, fastest delivery, price low → high, price high → low) and price band filters.
- Search across restaurant name, cuisine, description and dishes.
- Restaurant cards with rating, review count, delivery time, delivery fee, price for two, area, cuisine and badges.
- Friendly empty state when filters return nothing, with one-tap reset.

### Restaurant page
- Cover hero with rating, delivery time, fee, price for two and area; closed-restaurant banner when a kitchen is not accepting orders.
- Menu grouped by category with veg/non-veg marks, bestseller tags, descriptions, prices and stock state. Out-of-stock items are visibly unavailable and cannot be added.
- Sticky order panel on desktop, sticky cart bar on mobile.
- Delivery information, rating summary, clickable 1–5 star breakdown bars, and the full review section.
- "Other places people love" recommendations.

### Reviews you can trust
- Only customers with a **delivered order** can review it; every review carries a **Verified purchase** badge. **One review per delivered order** (enforced by a unique constraint and the API).
- 1–5 star rating, written review (10–1000 characters) and up to **3 photos** (compressed to max 1280px JPEG in the browser before upload).
- Sort reviews by newest / highest / lowest; filter by all, with photos, or a specific star rating; "Show more" pagination.
- Average rating and star breakdown are **recalculated from approved reviews only** inside the same transaction as every create/edit/delete/moderate action.
- Authors can edit or delete their own reviews; edits are reflected instantly on the restaurant page.
- Anyone signed in can report a review with a reason + optional detail (one report per user per review). Moderators can dismiss reports, remove a review, or restore it.
- Empty state for restaurants with no reviews yet ("Be the first to review …").
- Review form keeps the user's text and rating when validation or the server fails; duplicate submissions surface a shortcut to the existing review.

### Order & track
- One-restaurant cart persisted in `localStorage`, with quantity steppers, live server re-validation of prices, stock and restaurant availability, GST (5%) and delivery fee.
- Checkout with delivery details, inline validation, **Pay on Delivery** or a **simulated card payment**, and a real **payment failure + retry** path.
- Server recomputes every line total and the final bill from live database prices; the client's totals are never trusted.
- Order confirmation, status timeline (placed → preparing → out for delivery → delivered), order history with status tabs, delivery and payment summaries.
- Demo "Confirm delivery received" action (there is no restaurant/rider app in v1) which marks an order delivered and unlocks its review.
- Auth: signup, login, logout, account page with profile name editing, stats, orders awaiting review, and all of the user's reviews (including removed ones).

### Trust & safety
- `/admin` moderation dashboard for `admin` role users: open reports queue, reported review context (reports, reasons, reporters, photos), dismiss / remove actions, removed-review list with restore, and platform stats.
- Removing a review sets its status to `removed`, closes its open reports and recalculates the restaurant rating; restoring reverses it.

### Analytics
- All eight PRD analytics events are captured, stored in Postgres (`analytics_events`) and mirrored to GA4 when `NEXT_PUBLIC_GA_ID` is configured. See [Analytics events](#analytics-events).

---

## Demo accounts & quick tour

| Role | Email | Password | What it unlocks |
| --- | --- | --- | --- |
| Customer demo | `demo@biteboard.app` | `demo1234` | Order history, 2 published reviews, a delivered unreviewed order at **Punjab Junction** and an `out_for_delivery` order at **Biryani Bhavan** |
| Moderator | `admin@biteboard.app` | `admin1234` | Moderation dashboard with one open report (on Aditya Rao's 1★ review of **Wok This Way**) |

Every seeded reviewer (e.g. `priya@example.com`, `aditya@example.com`) also uses `demo1234`. The login page has one-tap **Use** buttons for the two demo accounts.

### A five-minute tour

1. **Home** — search "biryani", tap the **Biryani** or **Pizza** chip, change sort and price filters.
2. **Momo Mania** — a restaurant with no reviews yet; the review section shows *"Be the first to review Momo Mania"*.
3. **Tandoor Trails** — a closed restaurant; the closed banner appears and ordering is disabled.
4. **Patty Palace** — open **Peri Peri Fries**; it shows *"Sold out right now"* and has no Add button.
5. Add the **Classic Veggie Supreme Burger**, open the cart, and head to checkout (log in as the demo customer when prompted; you return to checkout).
6. Choose **Credit / Debit card**:
   - **Declined card:** `4000 0000 0000 0002` (any future expiry, any CVV) → *"Payment failed"* banner, all form fields and the cart are kept, and the button becomes **Retry payment**.
   - **Success card:** `4242 4242 4242 4242` → order is placed and you land on the confirmation page.
   - Or simply use **Pay on Delivery**.
7. On the order page press **Confirm delivery received**, then **Write a review** — try submitting a short review first to see the text retained, attach a photo, and publish. You are returned to the restaurant's review section.
8. **My account** (`/account`) — edit or delete your review, update your display name, and see delivered orders still awaiting a review.
9. Log out, log in as the **Moderator**, open **Moderation** (`/admin`), review the open report and remove or restore the review; the restaurant rating updates immediately.

---

## Tech stack

- **Framework:** Next.js **16.5.3** (App Router, Turbopack, Server Components, Route Handlers) and React **19.3.1**
- **Language:** TypeScript
- **Styling:** Tailwind CSS v4 via `@tailwindcss/turbopack`, custom design tokens in `src/app/globals.css`
- **Fonts:** Plus Jakarta Sans + Fraunces via `next/font/google`
- **Database:** PostgreSQL on **Neon** (serverless), accessed with `pg` using parameterised SQL
- **Validation:** Zod
- **Auth:** bcryptjs password hashes + HS256 JWT (`jose`) in an `httpOnly`, `SameSite=Lax` cookie named `bb_session` (30 days); a Next.js proxy guards private routes optimistically
- **Images:** review photos are stored in Postgres (`BYTEA`), compressed client-side before upload, and streamed back by `/api/images/[imageId]`
- **Charts/carousel libraries:** none — the UI is deliberately dependency-light

---

## Run it locally

**Prerequisites:** Node.js 20.9+ (developed on Node 24), npm, and a PostgreSQL database (the project was built against Neon; any Postgres 14+ works).

```bash
npm install

# 1. Configure environment
cp .env.example .env      # Windows PowerShell: Copy-Item .env.example .env
#    then edit .env with your DATABASE_URL and AUTH_SECRET

# 2. Create tables and load the demo data
npm run db:migrate
npm run db:seed           # ⚠ wipes all BiteBoard tables before seeding

# 3. Start the app
npm run dev               # http://localhost:3000
```

`AUTH_SECRET` can be any long random string, e.g. `openssl rand -hex 32`.

> `db:seed` is destructive: it truncates all application tables and resets identities. Use it freely for demos; never run it against data you care about.

The seed creates **11 users, 12 Bengaluru restaurants, 10–11 menu items each, 63 orders (spread across statuses) and 61 reviews**, including one open report and one out-of-stock item (Peri Peri Fries at Patty Palace). Restaurant cover/thumb URLs are live Unsplash images.

---

## Environment variables

| Variable | Required | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | Yes | Neon/Postgres connection string. The app strips `sslmode`/`channel_binding` and connects with TLS (`rejectUnauthorized: false`). |
| `AUTH_SECRET` | Yes | Secret used to sign session JWTs (use 32+ random bytes). |
| `NEXT_PUBLIC_GA_ID` | No | GA4 measurement ID (e.g. `G-XXXXXXXXXX`). When set, the GA tag is loaded and every `trackEvent` call is mirrored to `gtag('event', …)`. |

`GITHUB_TOKEN` / `VERCEL_TOKEN` appear in the private local `.env` only for publishing this project; they are **not** read by the application, are not present in `.env.example`, and are ignored by git.

---

## Product rules & edge cases

| Area | Rule / behaviour |
| --- | --- |
| Cart | Client-side (`biteboard_cart_v1` in `localStorage`). One restaurant per cart — adding from another restaurant starts a fresh cart after confirmation. Max quantity 20 per item. |
| Price integrity | `/api/cart/validate` re-checks live prices, stock and open status when the cart/checkout opens. `/api/orders` recomputes all totals from the database inside a transaction. |
| Unavailable restaurant | Closed restaurants (e.g. Tandoor Trails) show a banner, menu items cannot be added, cart/checkout are blocked and the API returns `409 RESTAURANT_UNAVAILABLE`. |
| Out-of-stock item | Shown as *"Currently unavailable"* / *"Sold out right now"* with no Add button. If it was already in a cart from before, the cart flags it, checkout is blocked, and the API returns `409 ITEMS_UNAVAILABLE` (`code` included). |
| Payment failure | Card `4000000000000002` returns `402`; **no order is created** (the transaction rolls back). The checkout shows *"Payment failed"* with the server message, keeps the form and cart intact, and offers **Try again** or **Switch to Pay on Delivery**. Other well-formed test cards succeed. |
| Order creation | Server generates a unique `BB-XXXXXX` code, snapshots item names/prices/veg flags into `order_items`, and stores the full delivery address. |
| Order status | `placed → preparing → out_for_delivery → completed` (or `cancelled`). The demo's **Confirm delivery received** calls `POST /api/orders/:id/complete`; it is only allowed on active orders and is safe to retry. |
| Review eligibility | Only the owner of a **delivered** (`completed`) order can review it. Pending/preparing/out-for-delivery orders show *"Reviews unlock after delivery"* with the confirm-delivery shortcut; cancelled orders cannot be reviewed. |
| One review per order | Enforced by `UNIQUE (order_id)` in Postgres plus an application check. Duplicate submissions get `409 ALREADY_REVIEWED` with the existing `reviewId`; the form offers to open the existing review. |
| Review editing | Authors can PATCH rating, text, add/remove photos while the review is `approved`. Removed reviews cannot be edited or resubmitted. A review removed by a moderator does **not** free the order for a new review. |
| Review deletion | Author or moderator. Deletes images via cascade and recalculates the rating. The delivered order can then be reviewed again (no review exists). |
| Moderation | `review_reports.status`: `open` → `resolved` (review removed) or `dismissed` (kept live). Restoring a review sets it back to `approved` but does not reopen dismissed/resolved reports. |
| Ratings | `restaurants.average_rating` and `total_reviews` are recomputed from `reviews WHERE status = 'approved'` on every create, edit, delete, remove and restore. |
| Review images | Up to 3 per review, 1.5 MB each and 2.5 MB total (raw decoded bytes), validated by MIME magic bytes (JPEG/PNG/WebP). The browser resizes to max 1280 px JPEG before upload. |
| Logged-out access | `/account`, `/orders`, `/orders/:id`, `/checkout`, `/admin` redirect to `/login?next=…` (proxy for cookie-less requests, server-side session check as the source of truth). API routes return `401`. After login the user returns to the original path. |
| Admin access | `/admin` shows a "Moderators only" message to signed-in non-admins; admin API routes return `403`. |
| Forms | Validation errors are shown next to the relevant field (checkout and signup also move focus to the first invalid field), and user input is preserved on failure (checkout, login, signup, review form, report form, profile). |

### Order money rules
- Subtotal = Σ (live menu price × quantity).
- Delivery fee = restaurant's `delivery_fee`.
- GST = 5% of subtotal, rounded to 2 decimals.
- Total = subtotal + delivery fee + GST.
- Payment status: Pay on Delivery → `pending`; successful card → `paid`. COD orders are displayed as "Paid on delivery" once delivered.

---

## Analytics events

All events are fired through `trackEvent(name, properties)` (`src/lib/analytics.ts`). The client beacons JSON to `POST /api/events`, which validates the event name, attaches the signed-in user (if any), a pseudonymous per-browser `sessionId` and the page path, then inserts into `analytics_events`. That endpoint always responds `204` and never blocks or breaks the UI. When `NEXT_PUBLIC_GA_ID` is set, the same event is also sent to GA4 via `gtag`.

| Event | Fired when | Properties |
| --- | --- | --- |
| `restaurant_viewed` | A restaurant detail page loads (`TrackView`). | `restaurantId`, `slug`, `restaurantName`, `cuisine`, `averageRating`, `totalReviews` |
| `review_section_viewed` | The reviews section scrolls into view for the first time per page view (`IntersectionObserver`). | `restaurantId`, `restaurantName`, `totalReviews` |
| `menu_item_viewed` | A dish's details dialog is opened. | `itemId`, `itemName`, `restaurantId` |
| `add_to_cart` | An item is added from the menu row or item dialog. | `itemId`, `itemName`, `restaurantId`, `quantity`, `price` |
| `checkout_started` | The checkout page loads with a non-empty hydrated cart. | `restaurantId`, `restaurantName`, `itemCount`, `subtotal` |
| `order_completed` | `POST /api/orders` returns `201` and the order is confirmed at checkout. | `orderId`, `orderCode`, `total`, `paymentMethod`, `itemCount`, `restaurantId`, `restaurantName` |
| `review_submitted` | A review is created **or** an edit is saved. | `reviewId`, `orderId`, `restaurantId`, `restaurantName`, `rating`, `edited`, `hasImages`, `imageCount` |
| `review_reported` | A report is accepted. | `reviewId`, `restaurantId`, `reason` |

> **Note on `order_completed`:** it fires at the moment the order is successfully placed (the conversion at the end of the browse → cart → checkout funnel), not when the food is later marked delivered. The demo has no real fulfilment pipeline, so checkout success is the only reliable, user-driven conversion point; the property name follows the PRD event list. `order_completed` is therefore distinct from the order's *delivery* status.

No names, emails, phone numbers, addresses or card details are included in analytics properties.

---

## Architecture

```
src/
  app/
    page.tsx                    Discovery (server component, reads searchParams)
    restaurants/[slug]/page.tsx Restaurant detail + menu + reviews
    cart/page.tsx               Cart (client view with server re-validation)
    checkout/page.tsx           Checkout (auth required)
    orders/…                    Order history, order detail, write/edit review
    account/page.tsx            Profile, stats, pending reviews, my reviews
    admin/page.tsx              Moderation dashboard
    login/, signup/             Auth pages (redirect away if already signed in)
    api/
      auth/{signup,login,logout,profile}
      cart/validate
      orders (POST), orders/[orderId]/complete (POST)
      reviews (POST), reviews/[reviewId] (PATCH, DELETE), reviews/[reviewId]/report (POST)
      images/[imageId]          Serves review photos from BYTEA
      events                    Analytics ingestion
      admin/reviews/[reviewId]/moderate
    not-found.tsx, error.tsx, icon.svg, globals.css, layout.tsx
  components/                   Header, Footer, CartProvider, ToastProvider, restaurant menu/cart,
                                reviews UI, checkout, orders, account, admin, auth, UI primitives
  lib/
    db.ts                       Pool (cached on globalThis) + withTransaction
    queries.ts                  All read queries and DTO mapping
    types.ts                    Shared DTOs
    auth.ts                     Session JWT cookie helpers + getSessionUser (cached per request)
    analytics.ts                Event whitelist + trackEvent
    review-images.ts            Size limits + magic-byte validation
    ratings.ts                  recomputeRestaurantRating(client, restaurantId)
    constants.ts, format.ts     Shared constants and formatters
  proxy.ts                      Optimistic auth redirects for private paths
scripts/
  migrate.mjs                   Idempotent schema creation
  seed.mjs / seed-data.mjs      Destructive demo seed
```

**Rendering & caching:** `cacheComponents` is disabled so pages render per request (`cookies()` in the root layout opts the tree into dynamic rendering). Server components read through `queries.ts`; mutations go through route handlers and the client calls `router.refresh()` so fresh server data is fetched. No `loading.tsx` is used at the root, so `notFound()` and `redirect()` return real HTTP status codes.

**Auth flow:** signup/login hash or verify the password with bcrypt and set the `bb_session` JWT (HS256, `AUTH_SECRET`, 30 days) as an `httpOnly` cookie. `getSessionUser()` verifies the JWT and re-reads the user row; it is memoised per request with React `cache`. `src/proxy.ts` only checks for the presence of the cookie and redirects to `/login?next=…`; every private page and API route re-verifies properly. `safeNextPath()` only allows same-origin relative paths (no open redirects).

**Transactions:** order creation, order completion, review create/edit/delete, report creation and moderation run in `withTransaction`, taking row locks (`FOR UPDATE`) where needed and keeping the rating recomputation in the same transaction. Profile updates are a single atomic `UPDATE`.

---

## Database schema

| Table | Purpose | Key constraints |
| --- | --- | --- |
| `users` | Accounts and roles | `email UNIQUE`, `role IN ('user','admin')` |
| `restaurants` | Restaurants + denormalised rating and availability | `slug UNIQUE`, `is_available` |
| `menu_items` | Menu per restaurant | `availability IN ('available','out_of_stock')`, `price >= 0` |
| `orders` | Order header, delivery snapshot, status, payment state | `order_code UNIQUE`, status/payment CHECK constraints |
| `order_items` | Purchased line items with price snapshot | `item_id` nullable on menu deletion; `quantity > 0` |
| `reviews` | One verified review per order | `order_id UNIQUE`, `rating BETWEEN 1 AND 5`, `status IN ('approved','removed')` |
| `review_images` | Review photos stored as `BYTEA` | cascades with the review |
| `review_reports` | Reports on reviews | `UNIQUE (review_id, user_id)`, `status IN ('open','resolved','dismissed')` |
| `analytics_events` | Product analytics | `event_name`, `user_id`, `session_id`, `path`, `properties JSONB`, `created_at` |

Schema lives in `scripts/migrate.mjs` (idempotent `CREATE TABLE IF NOT EXISTS`, `CREATE INDEX IF NOT EXISTS`).

---

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the dev server. |
| `npm run build` / `npm start` | Production build / serve. |
| `npm run lint` | ESLint (Next.js core-web-vitals + TypeScript rules). |
| `npm run db:migrate` | Apply the schema to `DATABASE_URL` in `.env`. |
| `npm run db:seed` | Reset and seed demo data (destructive). |

For remote environments where `--env-file` isn't convenient, the same scripts accept a pre-set `DATABASE_URL`:
`node scripts/migrate.mjs` and `node scripts/seed.mjs`.

---

## Deployment

The app is deployed on **Vercel** (Next.js) with **Neon** Postgres.

1. Import the repository into Vercel (or deploy with the Vercel CLI / API from the project root).
2. Set the production environment variables: `DATABASE_URL` (Neon pooled connection string), `AUTH_SECRET` (long random string) and optionally `NEXT_PUBLIC_GA_ID`.
3. Run `node scripts/migrate.mjs && node scripts/seed.mjs` once against the production `DATABASE_URL` to create and populate the demo database.
4. Deploy. Build command: `next build`; no custom output directory is needed.

Notes:
- Apply changes to the schema with `scripts/migrate.mjs`; it is safe to re-run.
- Review photos are stored in Postgres. Neon's free tier is ample for the demo (client-side compression keeps photos around 100–400 KB each), but for a real product you would move images to object storage/CDN.
- No secrets are committed to the repository; only `.env.example` is tracked.

---

## Verification

- `npx tsc --noEmit`, `npm run lint` and `npm run build` pass cleanly.
- An end-to-end API/browser pass exercised: anonymous redirects, login/signup/logout, discovery search/cuisine filters, closed and zero-review restaurants, out-of-stock validation, 402 card decline → retry → 201 order, 409 closed/out-of-stock/already-reviewed errors, order completion, review create/edit/delete, reporting (including duplicate report and self-report rejection), admin remove/restore with rating recalculation, profile validation, analytics ingestion, and the full checkout → delivery → photo review → edit → report journey in a real browser (including all eight analytics events arriving in `analytics_events`).
- The database is reseeded after testing so the shipped demo starts from the documented state.

---

## Decisions, assumptions & limitations

### Decisions & assumptions
- **Single city:** Bengaluru only (launch city in the PRD; multi-city is a non-goal for v1).
- **Verified-only reviews:** every review is tied to a delivered order, so all are "verified purchases". Reviews unlock only after delivery, enforced on both UI and API.
- **Moderation model:** reports go to a moderator dashboard; removal hides the review and excludes it from ratings. Removed reviews stay attached to the order (users cannot re-review around moderation) and can be restored.
- **Demo delivery:** no restaurant/rider app exists, so "Confirm delivery received" on an active order simulates fulfilment. Seeded orders cover every status, including a cancelled order and an out-for-delivery order.
- **Simulated payments:** "Pay on Delivery" creates an order with `pending` payment. Card payments are simulated with no real gateway; declined card `4000000000000002` exercises the failure path, everything else well-formed succeeds. Card details are never stored.
- **Cart storage:** anonymous carts live in `localStorage` so people can browse and build a cart before signing in; the server validates at every transition and recalculates at order time.
- **Images in Postgres:** keeps deployment simple (only a database dependency) and lets photos follow reviews through delete/moderation cascades.
- **No analytics vendor lock-in:** events are stored in our own database and mirrored to GA4 only if configured.
- **Pricing:** 5% GST and a flat per-restaurant delivery fee; no coupons, tips, or surge pricing in v1.

### Known limitations (intentionally out of scope for v1)
- No AI recommendations or AI review summaries, social features, messaging, ads, loyalty/rewards, reservations or multi-city support.
- No restaurant-facing or rider-facing apps; order progression beyond "Confirm delivery received" is seeded/manual rather than simulated over time.
- No password reset / email verification, saved addresses or saved payment methods; profile editing is limited to display name.
- Search is a case-insensitive substring match across restaurant fields and menu item names (no fuzzy matching or learned ranking).
- No admin UI for managing restaurants/menu items or toggling availability — that is done through SQL/seed data.
- No upload of a custom profile picture (schema has `profile_image`, UI uses initials avatars).
- Analytics are captured and stored, but there is no dedicated analytics dashboard beyond aggregate event counts on the moderation page.
- Rate limiting/abuse protection beyond uniqueness constraints is not implemented (demo scope).
