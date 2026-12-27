// Seeds BiteBoard with demo restaurants, menus, users, orders and reviews.
// WARNING: this wipes all existing rows in the application tables first.
// Usage: node --env-file=.env scripts/seed.mjs
import crypto from "node:crypto";
import pg from "pg";
import bcrypt from "bcryptjs";
import { USERS, RESTAURANTS, DEMO_ORDERS, cover, thumb } from "./seed-data.mjs";

if (!process.env.DATABASE_URL) {
  console.error("DATABASE_URL is not set. Run with: node --env-file=.env scripts/seed.mjs");
  process.exit(1);
}

const url = new URL(process.env.DATABASE_URL);
url.searchParams.delete("channel_binding");
const pool = new pg.Pool({ connectionString: url.toString(), ssl: { rejectUnauthorized: false }, max: 2 });
const client = await pool.connect();

const TAX_RATE = 0.05;
const round2 = (n) => Math.round(n * 100) / 100;
const usedCodes = new Set();
function makeOrderCode() {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  for (;;) {
    let code = "BB-";
    const bytes = crypto.randomBytes(6);
    for (let i = 0; i < 6; i++) code += alphabet[bytes[i] % alphabet.length];
    if (!usedCodes.has(code)) {
      usedCodes.add(code);
      return code;
    }
  }
}

const ADDRESSES = [
  "Flat 302, Lakeview Residency, 4th Cross, Indiranagar, Bengaluru 560038",
  "No. 18, Sunrise Apartments, 2nd Main, Koramangala, Bengaluru 560034",
  "B-704, Palm Meadows, 27th Main, HSR Layout, Bengaluru 560102",
  "Flat 12A, Green Acres, 9th Cross, Jayanagar, Bengaluru 560041",
  "House 44, 3rd Block, Basavanagudi, Bengaluru 560004",
  "Flat 501, Skyline Heights, Whitefield Main Road, Bengaluru 560066",
  "No. 7, Rose Villa, 5th Cross, BTM Layout, Bengaluru 560076",
  "Flat 210, Maple Court, Church Street, Bengaluru 560001",
  "No. 92, 2nd Floor, 12th Main, Rajajinagar, Bengaluru 560010",
  "Flat 8B, Ivory Towers, Kalyan Nagar, Bengaluru 560043",
];

async function main() {
  await client.query("BEGIN");

  // 1. Wipe (restart identities, cascade to dependants)
  await client.query(
    "TRUNCATE analytics_events, review_reports, review_images, reviews, order_items, orders, menu_items, restaurants, users RESTART IDENTITY CASCADE"
  );

  // 2. Users
  const userIds = {};
  const userRows = [];
  for (let i = 0; i < USERS.length; i++) {
    const u = USERS[i];
    const hash = await bcrypt.hash(u.password, 10);
    const res = await client.query(
      "INSERT INTO users (name, email, password_hash, role, created_at) VALUES ($1, $2, $3, $4, now() - make_interval(days => $5)) RETURNING user_id",
      [u.name, u.email, hash, u.role, 90 - i * 3]
    );
    userIds[u.key] = res.rows[0].user_id;
    userRows.push({ ...u, id: userIds[u.key] });
  }

  // 3. Restaurants + menus
  const restaurantIds = {};
  const menuBySlug = {};
  for (const r of RESTAURANTS) {
    const res = await client.query(
      `INSERT INTO restaurants
         (name, slug, description, cuisine, address, area, city, price_for_two, delivery_time_min, delivery_fee, image_url, cover_url, is_available, is_featured, created_at)
       VALUES ($1,$2,$3,$4,$5,$6,'Bengaluru',$7,$8,$9,$10,$11,$12,$13, now() - make_interval(days => $14))
       RETURNING restaurant_id`,
      [
        r.name, r.slug, r.description, r.cuisine, r.address, r.area, r.priceForTwo, r.deliveryTimeMin,
        r.deliveryFee, cover(r.image), cover(r.cover), r.isAvailable !== false, !!r.isFeatured,
        r.reviews.length === 0 ? 4 : 120,
      ]
    );
    const restaurantId = res.rows[0].restaurant_id;
    restaurantIds[r.slug] = restaurantId;
    menuBySlug[r.slug] = {};

    for (const item of r.menu) {
      const mres = await client.query(
        `INSERT INTO menu_items (restaurant_id, item_name, description, price, category, image_url, is_veg, is_bestseller, availability)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING item_id`,
        [
          restaurantId, item.itemName, item.description, item.price, item.category, thumb(item.image),
          item.isVeg, !!item.bestseller, item.availability || "available",
        ]
      );
      menuBySlug[r.slug][item.itemName] = { id: mres.rows[0].item_id, price: item.price, isVeg: item.isVeg };
    }
  }

  // 4. Orders + reviews (every seeded review is tied to a completed, verified order)
  let orderCount = 0;
  let reviewCount = 0;
  let reportCount = 0;
  const now = Date.now();

  async function createOrder({ slug, userId, items, createdAt, status, paymentStatus, paymentMethod, addressIdx }) {
    const restaurantId = restaurantIds[slug];
    const deliveryFee = Number(RESTAURANTS.find((r) => r.slug === slug).deliveryFee);
    let subtotal = 0;
    const lines = [];
    for (const [name, qty] of items) {
      const menuItem = menuBySlug[slug][name];
      if (!menuItem) throw new Error(`Unknown menu item "${name}" at ${slug}`);
      const lineTotal = round2(menuItem.price * qty);
      subtotal = round2(subtotal + lineTotal);
      lines.push({ ...menuItem, name, qty, lineTotal });
    }
    const tax = round2(subtotal * TAX_RATE);
    const total = round2(subtotal + deliveryFee + tax);
    const completedAt = status === "completed" ? new Date(createdAt.getTime() + 35 * 60 * 1000) : null;
    const res = await client.query(
      `INSERT INTO orders
         (order_code, user_id, restaurant_id, subtotal, delivery_fee, tax, total_amount, status, payment_method, payment_status,
          delivery_name, delivery_phone, delivery_address, created_at, updated_at, completed_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$14,$15) RETURNING order_id`,
      [
        makeOrderCode(), userId, restaurantId, subtotal, deliveryFee, tax, total, status, paymentMethod, paymentStatus,
        "BiteBoard Customer", "98450" + String(10000 + ((addressIdx * 7919) % 89999)).slice(0, 5),
        ADDRESSES[addressIdx % ADDRESSES.length], createdAt, completedAt,
      ]
    );
    const orderId = res.rows[0].order_id;
    for (const l of lines) {
      await client.query(
        "INSERT INTO order_items (order_id, item_id, item_name, is_veg, unit_price, quantity, line_total) VALUES ($1,$2,$3,$4,$5,$6,$7)",
        [orderId, l.id, l.name, l.isVeg, l.price, l.qty, l.lineTotal]
      );
    }
    orderCount++;
    return orderId;
  }

  let seq = 0;
  for (const r of RESTAURANTS) {
    for (const review of r.reviews) {
      seq++;
      const userId = userIds[review.user];
      if (!userId) throw new Error(`Unknown seed user ${review.user}`);
      const reviewAt = new Date(now - review.daysAgo * 86400000 - ((seq * 7 + 3) % 10) * 3600000);
      const orderAt = new Date(reviewAt.getTime() - 42 * 60 * 1000);
      const orderId = await createOrder({
        slug: r.slug,
        userId,
        items: review.items.map((it) => (Array.isArray(it) ? it : [it, 1])),
        createdAt: orderAt,
        status: "completed",
        paymentStatus: "paid",
        paymentMethod: seq % 3 === 0 ? "cod" : "card",
        addressIdx: userId,
      });
      const rres = await client.query(
        `INSERT INTO reviews (user_id, restaurant_id, order_id, rating, review_text, is_verified, status, created_at, updated_at)
         VALUES ($1,$2,$3,$4,$5,TRUE,'approved',$6,$6) RETURNING review_id`,
        [userId, restaurantIds[r.slug], orderId, review.rating, review.text, reviewAt]
      );
      reviewCount++;
      if (review.report) {
        await client.query(
          "INSERT INTO review_reports (review_id, user_id, reason, detail, status, created_at) VALUES ($1,$2,$3,$4,'open',$5)",
          [rres.rows[0].review_id, userIds[review.report.by], review.report.reason, review.report.detail || "", new Date(reviewAt.getTime() + 6 * 3600000)]
        );
        reportCount++;
      }
    }
  }

  // 5. Extra demo-account orders
  for (const o of DEMO_ORDERS) {
    await createOrder({
      slug: o.restaurantSlug,
      userId: userIds.demo,
      items: o.items,
      createdAt: new Date(now - o.hoursAgo * 3600000),
      status: o.status,
      paymentStatus: o.payment,
      paymentMethod: o.payment === "paid" ? "card" : "cod",
      addressIdx: 0,
    });
  }

  // 6. Recompute aggregate ratings from approved reviews
  await client.query(`
    UPDATE restaurants r SET
      average_rating = COALESCE((SELECT ROUND(AVG(rating)::numeric, 2) FROM reviews WHERE restaurant_id = r.restaurant_id AND status = 'approved'), 0),
      total_reviews = (SELECT COUNT(*) FROM reviews WHERE restaurant_id = r.restaurant_id AND status = 'approved')
  `);

  await client.query("COMMIT");

  const summary = await client.query(
    "SELECT r.name, r.total_reviews, r.average_rating, r.is_available FROM restaurants r ORDER BY r.restaurant_id"
  );
  console.log(`Seeded ${userRows.length} users, ${RESTAURANTS.length} restaurants, ${orderCount} orders, ${reviewCount} reviews, ${reportCount} open report(s).`);
  for (const row of summary.rows) {
    console.log(`  ${row.name.padEnd(22)} ${String(row.total_reviews).padStart(2)} reviews  ★ ${row.average_rating}${row.is_available ? "" : "  (closed)"}`);
  }
}

try {
  await main();
} catch (err) {
  await client.query("ROLLBACK").catch(() => {});
  console.error("Seed failed:", err);
  process.exitCode = 1;
} finally {
  client.release();
  await pool.end();
}
