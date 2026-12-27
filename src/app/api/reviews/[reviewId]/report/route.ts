import { z } from "zod";
import { withTransaction } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";
import { fail, ok, readJson } from "@/lib/api";
import { REPORT_REASONS } from "@/lib/constants";

const schema = z.object({
  reason: z.enum(REPORT_REASONS, { message: "Choose a reason for reporting this review." }),
  detail: z.string().trim().max(300, "Keep the details under 300 characters.").optional().default(""),
});

class HttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

/** Flag a review for moderation. One report per user per review. */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ reviewId: string }> }
) {
  const user = await getSessionUser();
  if (!user) return fail("Please log in to report a review.", 401);

  const { reviewId: rawId } = await params;
  const reviewId = Number(rawId);
  if (!Number.isInteger(reviewId) || reviewId <= 0) return fail("Review not found.", 404);

  const parsed = schema.safeParse(await readJson(request));
  if (!parsed.success) {
    return fail(parsed.error.issues[0]?.message ?? "Choose a reason for reporting this review.", 400);
  }
  const { reason, detail } = parsed.data;

  try {
    await withTransaction(async (client) => {
      const reviewRes = await client.query<{ userId: number; status: string }>(
        `SELECT user_id AS "userId", status FROM reviews WHERE review_id = $1`,
        [reviewId]
      );
      const review = reviewRes.rows[0];
      if (!review || review.status !== "approved") throw new HttpError(404, "That review is no longer available.");
      if (review.userId === user.userId) throw new HttpError(400, "You can't report your own review.");

      const inserted = await client.query<{ reportId: number }>(
        `INSERT INTO review_reports (review_id, user_id, reason, detail)
         VALUES ($1,$2,$3,$4)
         ON CONFLICT (review_id, user_id) DO NOTHING
         RETURNING report_id AS "reportId"`,
        [reviewId, user.userId, reason, detail]
      );
      if (!inserted.rows[0]) {
        throw new HttpError(409, "You've already reported this review. Our moderators will take a look.");
      }
    });
    return ok({ reported: true }, 201);
  } catch (error) {
    if (error instanceof HttpError) return fail(error.message, error.status);
    console.error("Review report failed:", error);
    return fail("We couldn't submit your report right now. Please try again.", 500);
  }
}
