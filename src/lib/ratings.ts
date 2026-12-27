import type { PoolClient } from "pg";

/**
 * Recalculate a restaurant's aggregate rating from its approved reviews.
 * Must be called inside the same transaction that adds/edits/removes a review
 * (or changes its moderation status) so ratings never drift.
 */
export async function recomputeRestaurantRating(client: PoolClient, restaurantId: number): Promise<void> {
  await client.query(
    `UPDATE restaurants r
     SET average_rating = COALESCE((
           SELECT ROUND(AVG(rating)::numeric, 2) FROM reviews
           WHERE restaurant_id = r.restaurant_id AND status = 'approved'
         ), 0),
         total_reviews = (
           SELECT COUNT(*) FROM reviews
           WHERE restaurant_id = r.restaurant_id AND status = 'approved'
         )
     WHERE r.restaurant_id = $1`,
    [restaurantId]
  );
}
