import { query } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";
import { fail, ok } from "@/lib/api";
import type { OrderStatus } from "@/lib/types";

/**
 * Marks an order as delivered. In this MVP there is no restaurant or rider
 * app, so the customer can confirm receipt from their order page (which is
 * also what unlocks the post-order review).
 */
export async function POST(
  _request: Request,
  { params }: { params: Promise<{ orderId: string }> }
) {
  const user = await getSessionUser();
  if (!user) return fail("Please log in first.", 401);

  const { orderId: rawId } = await params;
  const orderId = Number(rawId);
  if (!Number.isInteger(orderId) || orderId <= 0) return fail("Order not found.", 404);

  try {
    const rows = await query<{ userId: number; status: OrderStatus }>(
      `SELECT user_id AS "userId", status FROM orders WHERE order_id = $1`,
      [orderId]
    );
    const order = rows[0];
    if (!order) return fail("Order not found.", 404);
    if (order.userId !== user.userId && user.role !== "admin") {
      return fail("You don't have access to this order.", 403);
    }
    if (order.status === "completed") return ok({ status: "completed" });
    if (order.status === "cancelled") {
      return fail("This order was cancelled and can't be marked as delivered.", 409);
    }

    const updated = await query<{ status: string }>(
      `UPDATE orders
       SET status = 'completed',
           completed_at = now(),
           updated_at = now(),
           payment_status = CASE WHEN payment_method = 'cod' THEN 'paid' ELSE payment_status END
       WHERE order_id = $1
       RETURNING status`,
      [orderId]
    );
    return ok({ status: updated[0]?.status ?? "completed" });
  } catch (error) {
    console.error("Order completion failed:", error);
    return fail("We couldn't update your order right now. Please try again.", 500);
  }
}
