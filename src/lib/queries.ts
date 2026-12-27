import { query } from "./db";
import type {
  AdminStats,
  CartValidationResponse,
  EligibleOrder,
  MenuItem,
  ModerationReview,
  OrderStatus,
  OrderView,
  PaymentStatus,
  RestaurantSummary,
  ReviewStatus,
  ReviewView,
} from "./types";

const iso = (value: unknown): string => new Date(value as string | Date).toISOString();
const isoOrNull = (value: unknown): string | null =>
  value === null || value === undefined ? null : iso(value);

const RESTAURANT_COLUMNS = `
  r.restaurant_id AS "restaurantId",
  r.name,
  r.slug,
  r.description,
  r.cuisine,
  r.address,
  r.area,
  r.city,
  r.price_for_two AS "priceForTwo",
  r.delivery_time_min AS "deliveryTimeMin",
  r.delivery_fee::float8 AS "deliveryFee",
  r.image_url AS "imageUrl",
  r.cover_url AS "coverUrl",
  r.average_rating::float8 AS "averageRating",
  r.total_reviews AS "totalReviews",
  r.is_available AS "isAvailable",
  r.is_featured AS "isFeatured"
`;

function escapeLike(input: string): string {
  return input.replace(/[\\%_]/g, (m) => `\\${m}`);
}

export type RestaurantSort = "recommended" | "rating" | "delivery" | "price_low" | "price_high";

const SORT_SQL: Record<RestaurantSort, string> = {
  recommended:
    "r.is_available DESC, r.is_featured DESC, r.average_rating DESC, r.total_reviews DESC, r.restaurant_id ASC",
  rating: "r.is_available DESC, r.average_rating DESC, r.total_reviews DESC, r.restaurant_id ASC",
  delivery: "r.is_available DESC, r.delivery_time_min ASC, r.average_rating DESC",
  price_low: "r.is_available DESC, r.price_for_two ASC, r.average_rating DESC",
  price_high: "r.is_available DESC, r.price_for_two DESC, r.average_rating DESC",
};

export async function getRestaurants(opts: {
  q?: string;
  cuisine?: string;
  sort?: string;
}): Promise<RestaurantSummary[]> {
  const where: string[] = [];
  const params: unknown[] = [];

  const q = opts.q?.trim();
  if (q) {
    params.push(`%${escapeLike(q)}%`);
    const p = `$${params.length}`;
    where.push(
      `(r.name ILIKE ${p} OR r.cuisine ILIKE ${p} OR r.description ILIKE ${p} OR r.area ILIKE ${p}
        OR EXISTS (SELECT 1 FROM menu_items mi WHERE mi.restaurant_id = r.restaurant_id AND (mi.item_name ILIKE ${p} OR mi.category ILIKE ${p})))`
    );
  }

  const cuisine = opts.cuisine?.trim();
  if (cuisine && cuisine.toLowerCase() !== "all") {
    params.push(cuisine);
    const p = `$${params.length}`;
    where.push(
      `EXISTS (SELECT 1 FROM unnest(string_to_array(r.cuisine, ',')) AS c WHERE lower(trim(c)) = lower(${p}))`
    );
  }

  const sort: RestaurantSort =
    opts.sort && opts.sort in SORT_SQL ? (opts.sort as RestaurantSort) : "recommended";

  const sql = `SELECT ${RESTAURANT_COLUMNS} FROM restaurants r
    ${where.length ? `WHERE ${where.join(" AND ")}` : ""}
    ORDER BY ${SORT_SQL[sort]}`;
  return query<RestaurantSummary>(sql, params);
}

export async function getCuisines(): Promise<string[]> {
  const rows = await query<{ cuisine: string }>(
    `SELECT DISTINCT trim(c) AS cuisine
     FROM restaurants, unnest(string_to_array(cuisine, ',')) AS c
     ORDER BY 1`
  );
  return rows.map((r) => r.cuisine);
}

export async function getDiscoveryStats(): Promise<{
  restaurantCount: number;
  reviewCount: number;
}> {
  const rows = await query<{ restaurantCount: number; reviewCount: number }>(
    `SELECT (SELECT COUNT(*)::int FROM restaurants) AS "restaurantCount",
            (SELECT COALESCE(SUM(total_reviews), 0)::int FROM restaurants) AS "reviewCount"`
  );
  return rows[0] ?? { restaurantCount: 0, reviewCount: 0 };
}

export async function getRestaurantBySlug(slug: string): Promise<RestaurantSummary | null> {
  const rows = await query<RestaurantSummary>(
    `SELECT ${RESTAURANT_COLUMNS} FROM restaurants r WHERE r.slug = $1 LIMIT 1`,
    [slug]
  );
  return rows[0] ?? null;
}

export async function getRestaurantById(restaurantId: number): Promise<RestaurantSummary | null> {
  const rows = await query<RestaurantSummary>(
    `SELECT ${RESTAURANT_COLUMNS} FROM restaurants r WHERE r.restaurant_id = $1 LIMIT 1`,
    [restaurantId]
  );
  return rows[0] ?? null;
}

export async function getMenuItems(restaurantId: number): Promise<MenuItem[]> {
  return query<MenuItem>(
    `SELECT item_id AS "itemId", restaurant_id AS "restaurantId", item_name AS "itemName",
            description, price::float8 AS price, category, image_url AS "imageUrl",
            is_veg AS "isVeg", is_bestseller AS "isBestseller", availability
     FROM menu_items WHERE restaurant_id = $1 ORDER BY item_id ASC`,
    [restaurantId]
  );
}

type ReviewRow = {
  reviewId: number;
  userId: number;
  userName: string;
  orderId: number;
  orderCode: string;
  rating: number;
  reviewText: string;
  isVerified: boolean;
  status?: ReviewStatus;
  createdAt: Date | string;
  updatedAt: Date | string;
  imageIds: number[];
  reportedByViewer?: boolean;
  restaurantId?: number;
  restaurantName?: string;
  restaurantSlug?: string;
};

function mapReview(row: ReviewRow): ReviewView {
  return {
    reviewId: row.reviewId,
    userId: row.userId,
    userName: row.userName,
    orderId: row.orderId,
    orderCode: row.orderCode,
    rating: row.rating,
    reviewText: row.reviewText,
    isVerified: row.isVerified,
    status: row.status,
    createdAt: iso(row.createdAt),
    updatedAt: iso(row.updatedAt),
    imageIds: (row.imageIds ?? []).map((id) => Number(id)),
    reportedByViewer: row.reportedByViewer ?? false,
    restaurantId: row.restaurantId,
    restaurantName: row.restaurantName,
    restaurantSlug: row.restaurantSlug,
  };
}

const REVIEW_SELECT = `
  SELECT rv.review_id AS "reviewId", rv.user_id AS "userId", u.name AS "userName",
         rv.order_id AS "orderId", o.order_code AS "orderCode", rv.rating,
         rv.review_text AS "reviewText", rv.is_verified AS "isVerified", rv.status,
         rv.created_at AS "createdAt", rv.updated_at AS "updatedAt",
         COALESCE((SELECT json_agg(ri.image_id ORDER BY ri.image_id) FROM review_images ri WHERE ri.review_id = rv.review_id), '[]'::json) AS "imageIds",
         EXISTS (SELECT 1 FROM review_reports rr WHERE rr.review_id = rv.review_id AND rr.user_id = $2) AS "reportedByViewer"
  FROM reviews rv
  JOIN users u ON u.user_id = rv.user_id
  JOIN orders o ON o.order_id = rv.order_id
`;

export async function getRestaurantReviews(
  restaurantId: number,
  viewerId: number | null
): Promise<ReviewView[]> {
  const rows = await query<ReviewRow>(
    `${REVIEW_SELECT} WHERE rv.restaurant_id = $1 AND rv.status = 'approved' ORDER BY rv.created_at DESC`,
    [restaurantId, viewerId]
  );
  return rows.map(mapReview);
}

export async function getReviewByOrderId(orderId: number): Promise<ReviewView | null> {
  const rows = await query<ReviewRow>(`${REVIEW_SELECT} WHERE rv.order_id = $1 LIMIT 1`, [orderId, null]);
  const row = rows[0];
  return row ? mapReview(row) : null;
}

export async function getReviewById(reviewId: number): Promise<ReviewView | null> {
  const rows = await query<ReviewRow>(`${REVIEW_SELECT} WHERE rv.review_id = $1 LIMIT 1`, [reviewId, null]);
  const row = rows[0];
  return row ? mapReview(row) : null;
}

export async function getUserReviews(userId: number): Promise<ReviewView[]> {
  const rows = await query<ReviewRow>(
    `SELECT rv.review_id AS "reviewId", rv.user_id AS "userId", u.name AS "userName",
            rv.order_id AS "orderId", o.order_code AS "orderCode", rv.rating,
            rv.review_text AS "reviewText", rv.is_verified AS "isVerified", rv.status,
            rv.created_at AS "createdAt", rv.updated_at AS "updatedAt",
            rv.restaurant_id AS "restaurantId", rs.name AS "restaurantName", rs.slug AS "restaurantSlug",
            COALESCE((SELECT json_agg(ri.image_id ORDER BY ri.image_id) FROM review_images ri WHERE ri.review_id = rv.review_id), '[]'::json) AS "imageIds"
     FROM reviews rv
     JOIN users u ON u.user_id = rv.user_id
     JOIN orders o ON o.order_id = rv.order_id
     JOIN restaurants rs ON rs.restaurant_id = rv.restaurant_id
     WHERE rv.user_id = $1
     ORDER BY rv.created_at DESC`,
    [userId]
  );
  return rows.map(mapReview);
}

export async function getEligibleOrdersForRestaurant(
  userId: number,
  restaurantId: number
): Promise<EligibleOrder[]> {
  const rows = await query<{ orderId: number; orderCode: string; createdAt: Date | string }>(
    `SELECT o.order_id AS "orderId", o.order_code AS "orderCode", o.created_at AS "createdAt"
     FROM orders o
     LEFT JOIN reviews rv ON rv.order_id = o.order_id
     WHERE o.user_id = $1 AND o.restaurant_id = $2 AND o.status = 'completed' AND rv.review_id IS NULL
     ORDER BY o.completed_at DESC NULLS LAST`,
    [userId, restaurantId]
  );
  return rows.map((r) => ({ orderId: r.orderId, orderCode: r.orderCode, createdAt: iso(r.createdAt) }));
}

const ORDER_SELECT = `
  SELECT o.order_id AS "orderId", o.order_code AS "orderCode", o.user_id AS "userId",
         o.restaurant_id AS "restaurantId", rs.name AS "restaurantName", rs.slug AS "restaurantSlug",
         rs.image_url AS "restaurantImage", rs.area AS "restaurantArea",
         o.subtotal::float8 AS subtotal, o.delivery_fee::float8 AS "deliveryFee", o.tax::float8 AS tax,
         o.total_amount::float8 AS "totalAmount", o.status, o.payment_method AS "paymentMethod",
         o.payment_status AS "paymentStatus", o.delivery_name AS "deliveryName", o.delivery_phone AS "deliveryPhone",
         o.delivery_address AS "deliveryAddress", o.delivery_notes AS "deliveryNotes",
         o.created_at AS "createdAt", o.completed_at AS "completedAt",
         COALESCE((SELECT json_agg(json_build_object(
             'itemName', oi.item_name, 'quantity', oi.quantity, 'unitPrice', oi.unit_price::float8,
             'lineTotal', oi.line_total::float8, 'isVeg', oi.is_veg) ORDER BY oi.order_item_id)
           FROM order_items oi WHERE oi.order_id = o.order_id), '[]'::json) AS items,
         rv.review_id AS "reviewId", rv.rating AS "reviewRating", rv.status AS "reviewStatus"
  FROM orders o
  JOIN restaurants rs ON rs.restaurant_id = o.restaurant_id
  LEFT JOIN reviews rv ON rv.order_id = o.order_id
`;

type OrderRow = Omit<OrderView, "createdAt" | "completedAt" | "status" | "paymentStatus" | "reviewStatus"> & {
  createdAt: Date | string;
  completedAt: Date | string | null;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  reviewStatus: ReviewStatus | null;
};

function mapOrder(row: OrderRow): OrderView {
  return {
    ...row,
    createdAt: iso(row.createdAt),
    completedAt: isoOrNull(row.completedAt),
  };
}

export async function getOrdersForUser(userId: number): Promise<OrderView[]> {
  const rows = await query<OrderRow>(`${ORDER_SELECT} WHERE o.user_id = $1 ORDER BY o.created_at DESC`, [userId]);
  return rows.map(mapOrder);
}

export async function getOrderById(orderId: number): Promise<OrderView | null> {
  const rows = await query<OrderRow>(`${ORDER_SELECT} WHERE o.order_id = $1 LIMIT 1`, [orderId]);
  return rows[0] ? mapOrder(rows[0]) : null;
}

export async function getCartValidationData(restaurantId: number): Promise<CartValidationResponse | null> {
  const rows = await query<{
    restaurantId: number;
    name: string;
    slug: string;
    isAvailable: boolean;
    deliveryFee: number;
    deliveryTimeMin: number;
    items: CartValidationResponse["items"];
  }>(
    `SELECT r.restaurant_id AS "restaurantId", r.name, r.slug, r.is_available AS "isAvailable",
            r.delivery_fee::float8 AS "deliveryFee", r.delivery_time_min AS "deliveryTimeMin",
            COALESCE((SELECT json_agg(json_build_object(
                'itemId', mi.item_id, 'itemName', mi.item_name, 'price', mi.price::float8,
                'availability', mi.availability, 'imageUrl', mi.image_url, 'isVeg', mi.is_veg) ORDER BY mi.item_id)
              FROM menu_items mi WHERE mi.restaurant_id = r.restaurant_id), '[]'::json) AS items
     FROM restaurants r WHERE r.restaurant_id = $1 LIMIT 1`,
    [restaurantId]
  );
  const row = rows[0];
  if (!row) return null;
  return {
    restaurant: {
      restaurantId: row.restaurantId,
      name: row.name,
      slug: row.slug,
      isAvailable: row.isAvailable,
      deliveryFee: row.deliveryFee,
      deliveryTimeMin: row.deliveryTimeMin,
    },
    items: row.items ?? [],
  };
}

// ---------------------------------------------------------------------------
// Admin / moderation
// ---------------------------------------------------------------------------

export async function getAdminStats(): Promise<AdminStats> {
  const rows = await query<AdminStats>(
    `SELECT
       (SELECT COUNT(*)::int FROM users) AS "totalUsers",
       (SELECT COUNT(*)::int FROM orders) AS "totalOrders",
       (SELECT COUNT(*)::int FROM orders WHERE status = 'completed') AS "completedOrders",
       (SELECT COUNT(*)::int FROM orders WHERE status <> 'cancelled') AS "countedOrders",
       (SELECT COALESCE(SUM(total_amount), 0)::float8 FROM orders WHERE status <> 'cancelled') AS revenue,
       (SELECT COUNT(*)::int FROM reviews WHERE status = 'approved') AS "approvedReviews",
       (SELECT COUNT(*)::int FROM reviews WHERE status = 'removed') AS "removedReviews",
       (SELECT COUNT(*)::int FROM review_reports WHERE status = 'open') AS "openReports",
       (SELECT COUNT(*)::int FROM analytics_events) AS "eventsTracked"`
  );
  return rows[0];
}

type ModerationRow = Omit<ModerationReview, "createdAt" | "updatedAt" | "imageIds" | "reports"> & {
  createdAt: Date | string;
  updatedAt: Date | string;
  imageIds: number[];
  reports: Array<{
    reportId: number;
    reason: string;
    detail: string;
    status: "open" | "resolved" | "dismissed";
    createdAt: string | Date;
    reporterName: string | null;
  }>;
};

const MODERATION_SELECT = `
  SELECT rv.review_id AS "reviewId", rv.user_id AS "userId", u.name AS "userName",
         rv.restaurant_id AS "restaurantId", rs.name AS "restaurantName", rs.slug AS "restaurantSlug",
         rv.order_id AS "orderId", o.order_code AS "orderCode", rv.rating, rv.review_text AS "reviewText",
         rv.is_verified AS "isVerified", rv.status, rv.created_at AS "createdAt", rv.updated_at AS "updatedAt",
         COALESCE((SELECT json_agg(ri.image_id ORDER BY ri.image_id) FROM review_images ri WHERE ri.review_id = rv.review_id), '[]'::json) AS "imageIds",
         COALESCE((SELECT json_agg(json_build_object(
             'reportId', rr.report_id, 'reason', rr.reason, 'detail', rr.detail, 'status', rr.status,
             'createdAt', rr.created_at, 'reporterName', ru.name) ORDER BY rr.created_at)
           FROM review_reports rr LEFT JOIN users ru ON ru.user_id = rr.user_id
           WHERE rr.review_id = rv.review_id), '[]'::json) AS reports
  FROM reviews rv
  JOIN users u ON u.user_id = rv.user_id
  JOIN restaurants rs ON rs.restaurant_id = rv.restaurant_id
  JOIN orders o ON o.order_id = rv.order_id
`;

function mapModerationReview(row: ModerationRow): ModerationReview {
  return {
    ...row,
    createdAt: iso(row.createdAt),
    updatedAt: iso(row.updatedAt),
    imageIds: (row.imageIds ?? []).map((id) => Number(id)),
    reports: (row.reports ?? []).map((r) => ({ ...r, createdAt: iso(r.createdAt) })),
  };
}

/** Reviews that have at least one open report, for the moderation queue. */
export async function getModerationQueue(): Promise<ModerationReview[]> {
  const rows = await query<ModerationRow>(
    `${MODERATION_SELECT}
     WHERE EXISTS (SELECT 1 FROM review_reports rr WHERE rr.review_id = rv.review_id AND rr.status = 'open')
     ORDER BY rv.created_at DESC`
  );
  return rows.map(mapModerationReview);
}

export async function getRecentlyRemovedReviews(): Promise<ModerationReview[]> {
  const rows = await query<ModerationRow>(
    `${MODERATION_SELECT} WHERE rv.status = 'removed' ORDER BY rv.updated_at DESC LIMIT 10`
  );
  return rows.map(mapModerationReview);
}
