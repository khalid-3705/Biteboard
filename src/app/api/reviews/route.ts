import { z } from "zod";
import { withTransaction } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";
import { fail, ok, readJson } from "@/lib/api";
import { MAX_REVIEW_IMAGES, parseReviewImages } from "@/lib/review-images";
import { recomputeRestaurantRating } from "@/lib/ratings";

const schema = z.object({
  orderId: z.number().int().positive(),
  rating: z
    .number()
    .int()
    .min(1, "Pick a star rating from 1 to 5.")
    .max(5, "Pick a star rating from 1 to 5."),
  reviewText: z
    .string()
    .trim()
    .min(10, "Tell us a little more — reviews need at least 10 characters.")
    .max(1000, "Reviews can be up to 1000 characters."),
  images: z
    .array(z.string())
    .max(MAX_REVIEW_IMAGES, `You can upload up to ${MAX_REVIEW_IMAGES} photos.`)
    .optional()
    .default([]),
});

class HttpError extends Error {
  status: number;
  extra?: Record<string, unknown>;
  constructor(status: number, message: string, extra?: Record<string, unknown>) {
    super(message);
    this.status = status;
    this.extra = extra;
  }
}

/** Create a review for a completed order (one review per order, verified purchases only). */
export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) return fail("Please log in to write a review.", 401);

  const parsed = schema.safeParse(await readJson(request));
  if (!parsed.success) {
    return fail(parsed.error.issues[0]?.message ?? "Please check your review.", 400);
  }
  const { orderId, rating, reviewText } = parsed.data;

  const parsedImages = parseReviewImages(parsed.data.images);
  if ("error" in parsedImages) return fail(parsedImages.error, 400);

  try {
    const result = await withTransaction(async (client) => {
      const orderRes = await client.query<{
        userId: number;
        status: string;
        restaurantId: number;
        slug: string;
      }>(
        `SELECT o.user_id AS "userId", o.status, o.restaurant_id AS "restaurantId", r.slug
         FROM orders o JOIN restaurants r ON r.restaurant_id = o.restaurant_id
         WHERE o.order_id = $1
         FOR UPDATE OF o`,
        [orderId]
      );
      const order = orderRes.rows[0];
      if (!order) throw new HttpError(404, "We couldn't find that order.");
      if (order.userId !== user.userId) throw new HttpError(403, "You can only review your own orders.");
      if (order.status !== "completed") {
        throw new HttpError(409, "You can review this order once it has been delivered.");
      }

      const existing = await client.query<{ reviewId: number }>(
        `SELECT review_id AS "reviewId" FROM reviews WHERE order_id = $1`,
        [orderId]
      );
      if (existing.rows[0]) {
        throw new HttpError(
          409,
          "You've already reviewed this order. Edit your existing review instead.",
          { code: "ALREADY_REVIEWED", reviewId: existing.rows[0].reviewId }
        );
      }

      const inserted = await client.query<{ reviewId: number }>(
        `INSERT INTO reviews (user_id, restaurant_id, order_id, rating, review_text, is_verified, status)
         VALUES ($1,$2,$3,$4,$5,TRUE,'approved')
         RETURNING review_id AS "reviewId"`,
        [user.userId, order.restaurantId, orderId, rating, reviewText]
      );
      const reviewId = inserted.rows[0].reviewId;

      for (const image of parsedImages.images) {
        await client.query(
          `INSERT INTO review_images (review_id, mime, data) VALUES ($1,$2,$3)`,
          [reviewId, image.mime, image.data]
        );
      }

      await recomputeRestaurantRating(client, order.restaurantId);
      return { reviewId, restaurantSlug: order.slug };
    });

    return ok(result, 201);
  } catch (error) {
    if (error instanceof HttpError) return fail(error.message, error.status, error.extra);
    // Unique violation on order_id = a concurrent duplicate submission won the race.
    if ((error as { code?: string }).code === "23505") {
      return fail("You've already reviewed this order. Edit your existing review instead.", 409, {
        code: "ALREADY_REVIEWED",
      });
    }
    console.error("Review creation failed:", error);
    return fail("We couldn't publish your review right now. Your text is safe — please try again.", 500);
  }
}
