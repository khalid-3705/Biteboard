import { z } from "zod";
import { withTransaction } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";
import { fail, ok, readJson } from "@/lib/api";
import { MAX_REVIEW_IMAGES, parseReviewImages } from "@/lib/review-images";
import { recomputeRestaurantRating } from "@/lib/ratings";

const patchSchema = z.object({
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
  addImages: z
    .array(z.string())
    .max(MAX_REVIEW_IMAGES, `You can upload up to ${MAX_REVIEW_IMAGES} photos.`)
    .optional()
    .default([]),
  removeImageIds: z.array(z.number().int().positive()).max(20).optional().default([]),
});

class HttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

function parseReviewId(raw: string): number | null {
  const id = Number(raw);
  return Number.isInteger(id) && id > 0 ? id : null;
}

/** Edit your own review (rating, text and photos). */
export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ reviewId: string }> }
) {
  const user = await getSessionUser();
  if (!user) return fail("Please log in to edit your review.", 401);

  const { reviewId: rawId } = await params;
  const reviewId = parseReviewId(rawId);
  if (!reviewId) return fail("Review not found.", 404);

  const parsed = patchSchema.safeParse(await readJson(request));
  if (!parsed.success) {
    return fail(parsed.error.issues[0]?.message ?? "Please check your review.", 400);
  }

  const parsedImages = parseReviewImages(parsed.data.addImages);
  if ("error" in parsedImages) return fail(parsedImages.error, 400);

  const { rating, reviewText, removeImageIds } = parsed.data;

  try {
    const result = await withTransaction(async (client) => {
      const reviewRes = await client.query<{ userId: number; restaurantId: number; status: string }>(
        `SELECT user_id AS "userId", restaurant_id AS "restaurantId", status
         FROM reviews WHERE review_id = $1 FOR UPDATE`,
        [reviewId]
      );
      const review = reviewRes.rows[0];
      if (!review) throw new HttpError(404, "Review not found.");
      if (review.userId !== user.userId) throw new HttpError(403, "You can only edit your own review.");
      if (review.status !== "approved") {
        throw new HttpError(409, "This review was removed by moderation and can no longer be edited.");
      }

      const existingRes = await client.query<{ imageId: number }>(
        `SELECT image_id AS "imageId" FROM review_images WHERE review_id = $1`,
        [reviewId]
      );
      const existingIds = existingRes.rows.map((r) => r.imageId);
      const toRemove = existingIds.filter((id) => removeImageIds.includes(id));
      const kept = existingIds.length - toRemove.length;
      if (kept + parsedImages.images.length > MAX_REVIEW_IMAGES) {
        throw new HttpError(
          400,
          `A review can have up to ${MAX_REVIEW_IMAGES} photos. Remove a photo before adding another.`
        );
      }

      if (toRemove.length > 0) {
        await client.query(
          `DELETE FROM review_images WHERE review_id = $1 AND image_id = ANY($2::int[])`,
          [reviewId, toRemove]
        );
      }
      for (const image of parsedImages.images) {
        await client.query(
          `INSERT INTO review_images (review_id, mime, data) VALUES ($1,$2,$3)`,
          [reviewId, image.mime, image.data]
        );
      }

      await client.query(
        `UPDATE reviews SET rating = $1, review_text = $2, updated_at = now() WHERE review_id = $3`,
        [rating, reviewText, reviewId]
      );
      await recomputeRestaurantRating(client, review.restaurantId);

      const slugRes = await client.query<{ slug: string }>(
        `SELECT slug FROM restaurants WHERE restaurant_id = $1`,
        [review.restaurantId]
      );
      return { reviewId, restaurantSlug: slugRes.rows[0]?.slug ?? "" };
    });

    return ok(result);
  } catch (error) {
    if (error instanceof HttpError) return fail(error.message, error.status);
    console.error("Review update failed:", error);
    return fail("We couldn't update your review right now. Your changes are safe — please try again.", 500);
  }
}

/** Delete a review. Allowed for its author (and moderators). */
export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ reviewId: string }> }
) {
  const user = await getSessionUser();
  if (!user) return fail("Please log in to delete a review.", 401);

  const { reviewId: rawId } = await params;
  const reviewId = parseReviewId(rawId);
  if (!reviewId) return fail("Review not found.", 404);

  try {
    await withTransaction(async (client) => {
      const reviewRes = await client.query<{ userId: number; restaurantId: number }>(
        `SELECT user_id AS "userId", restaurant_id AS "restaurantId"
         FROM reviews WHERE review_id = $1 FOR UPDATE`,
        [reviewId]
      );
      const review = reviewRes.rows[0];
      if (!review) throw new HttpError(404, "Review not found.");
      if (review.userId !== user.userId && user.role !== "admin") {
        throw new HttpError(403, "You can only delete your own review.");
      }

      await client.query(`DELETE FROM reviews WHERE review_id = $1`, [reviewId]);
      await recomputeRestaurantRating(client, review.restaurantId);
    });
    return ok({ deleted: true });
  } catch (error) {
    if (error instanceof HttpError) return fail(error.message, error.status);
    console.error("Review deletion failed:", error);
    return fail("We couldn't delete your review right now. Please try again.", 500);
  }
}
