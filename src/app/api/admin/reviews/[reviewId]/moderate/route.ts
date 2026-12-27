import { z } from "zod";
import { withTransaction } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";
import { fail, ok, readJson } from "@/lib/api";
import { recomputeRestaurantRating } from "@/lib/ratings";

const schema = z.object({
  action: z.enum(["remove", "restore", "dismiss_reports"]),
});

class HttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

/** Moderator actions: remove a review, restore it, or dismiss its reports. */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ reviewId: string }> }
) {
  const user = await getSessionUser();
  if (!user) return fail("Please log in as a moderator.", 401);
  if (user.role !== "admin") return fail("Only moderators can perform this action.", 403);

  const { reviewId: rawId } = await params;
  const reviewId = Number(rawId);
  if (!Number.isInteger(reviewId) || reviewId <= 0) return fail("Review not found.", 404);

  const parsed = schema.safeParse(await readJson(request));
  if (!parsed.success) return fail("Unknown moderation action.", 400);
  const { action } = parsed.data;

  try {
    const result = await withTransaction(async (client) => {
      const reviewRes = await client.query<{ restaurantId: number; status: string }>(
        `SELECT restaurant_id AS "restaurantId", status FROM reviews WHERE review_id = $1 FOR UPDATE`,
        [reviewId]
      );
      const review = reviewRes.rows[0];
      if (!review) throw new HttpError(404, "Review not found.");

      if (action === "remove") {
        await client.query(
          `UPDATE reviews SET status = 'removed', updated_at = now() WHERE review_id = $1`,
          [reviewId]
        );
        await client.query(
          `UPDATE review_reports SET status = 'resolved' WHERE review_id = $1 AND status = 'open'`,
          [reviewId]
        );
        await recomputeRestaurantRating(client, review.restaurantId);
        return { reviewId, status: "removed" as const };
      }

      if (action === "restore") {
        await client.query(
          `UPDATE reviews SET status = 'approved', updated_at = now() WHERE review_id = $1`,
          [reviewId]
        );
        await recomputeRestaurantRating(client, review.restaurantId);
        return { reviewId, status: "approved" as const };
      }

      // dismiss_reports: keep the review live, close its open reports.
      await client.query(
        `UPDATE review_reports SET status = 'dismissed' WHERE review_id = $1 AND status = 'open'`,
        [reviewId]
      );
      return { reviewId, status: review.status };
    });

    return ok(result);
  } catch (error) {
    if (error instanceof HttpError) return fail(error.message, error.status);
    console.error("Moderation action failed:", error);
    return fail("We couldn't apply that moderation action right now. Please try again.", 500);
  }
}
