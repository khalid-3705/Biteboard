import crypto from "node:crypto";
import { z } from "zod";
import { withTransaction } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";
import { fail, ok, readJson } from "@/lib/api";
import { round2, TAX_RATE } from "@/lib/format";

const schema = z.object({
  restaurantId: z.number().int().positive(),
  items: z
    .array(z.object({ itemId: z.number().int().positive(), quantity: z.number().int().min(1).max(20) }))
    .min(1, "Your cart is empty.")
    .max(40, "Your cart has too many items."),
  delivery: z.object({
    name: z.string().trim().min(2, "Enter the recipient's name.").max(60),
    phone: z
      .string()
      .trim()
      .regex(/^[6-9]\d{9}$/, "Enter a valid 10-digit Indian mobile number."),
    address: z.string().trim().min(10, "Enter your full address (house, street, area).").max(300),
    landmark: z.string().trim().max(100).optional().default(""),
    city: z.string().trim().min(2).max(40).optional().default("Bengaluru"),
    pincode: z.string().trim().regex(/^\d{6}$/, "Enter a valid 6-digit pincode."),
    notes: z.string().trim().max(200).optional().default(""),
  }),
  payment: z.object({
    method: z.enum(["cod", "card"], { message: "Choose a payment method." }),
    card: z
      .object({
        number: z.string().max(40).optional().default(""),
        expiry: z.string().max(10).optional().default(""),
        cvv: z.string().max(5).optional().default(""),
        name: z.string().max(60).optional().default(""),
      })
      .optional(),
  }),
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

const ORDER_CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function makeOrderCode(): string {
  const bytes = crypto.randomBytes(6);
  let code = "BB-";
  for (let i = 0; i < 6; i++) code += ORDER_CODE_ALPHABET[bytes[i] % ORDER_CODE_ALPHABET.length];
  return code;
}

/**
 * Simulated card authorisation. Any well-formed test card succeeds except
 * 4000 0000 0000 0002, which always declines so the retry / error state can be
 * exercised end-to-end.
 */
function authoriseCard(card: { number: string; expiry: string; cvv: string; name?: string }): void {
  const digits = card.number.replace(/[\s-]/g, "");
  if (!/^\d{13,19}$/.test(digits)) throw new HttpError(400, "Enter a valid card number.");
  const match = /^(0[1-9]|1[0-2])\s*\/\s*(\d{2})$/.exec(card.expiry.trim());
  if (!match) throw new HttpError(400, "Enter the card expiry date as MM/YY.");
  const expMonth = Number(match[1]);
  const expYear = 2000 + Number(match[2]);
  const ist = new Date(Date.now() + 5.5 * 60 * 60 * 1000);
  const curYear = ist.getUTCFullYear();
  const curMonth = ist.getUTCMonth() + 1;
  if (expYear < curYear || (expYear === curYear && expMonth < curMonth)) {
    throw new HttpError(400, "That card has expired. Please use another card.");
  }
  if (!/^\d{3,4}$/.test(card.cvv.trim())) {
    throw new HttpError(400, "Enter the 3-digit CVV printed on the back of your card.");
  }
  if (digits === "4000000000000002") {
    throw new HttpError(
      402,
      "Your payment could not be completed by the bank. No amount was deducted — please try again or choose Pay on Delivery."
    );
  }
}

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) return fail("Please log in to place your order.", 401);

  const parsed = schema.safeParse(await readJson(request));
  if (!parsed.success) {
    return fail(parsed.error.issues[0]?.message ?? "Please check your order details.", 400);
  }
  const { restaurantId, items, delivery, payment } = parsed.data;

  // Merge duplicate lines and enforce a sane per-item cap.
  const mergedMap = new Map<number, number>();
  for (const line of items) {
    const next = (mergedMap.get(line.itemId) ?? 0) + line.quantity;
    if (next > 20) return fail("You can order at most 20 of a single item.", 400);
    mergedMap.set(line.itemId, next);
  }
  const merged = Array.from(mergedMap, ([itemId, quantity]) => ({ itemId, quantity }));
  if (merged.length > 30) return fail("Your cart has too many different items.", 400);

  try {
    const result = await withTransaction(async (client) => {
      const restaurantRes = await client.query<{
        name: string;
        deliveryFee: number;
        isAvailable: boolean;
      }>(
        `SELECT name, delivery_fee::float8 AS "deliveryFee", is_available AS "isAvailable"
         FROM restaurants WHERE restaurant_id = $1`,
        [restaurantId]
      );
      const restaurant = restaurantRes.rows[0];
      if (!restaurant) throw new HttpError(404, "That restaurant is no longer available on BiteBoard.");
      if (!restaurant.isAvailable) {
        throw new HttpError(
          409,
          `${restaurant.name} is currently not accepting orders. Please try again later.`,
          { code: "RESTAURANT_UNAVAILABLE" }
        );
      }

      const ids = merged.map((line) => line.itemId);
      const menuRes = await client.query<{
        itemId: number;
        itemName: string;
        price: number;
        isVeg: boolean;
        availability: string;
      }>(
        `SELECT item_id AS "itemId", item_name AS "itemName", price::float8 AS price,
                is_veg AS "isVeg", availability
         FROM menu_items WHERE restaurant_id = $1 AND item_id = ANY($2::int[])`,
        [restaurantId, ids]
      );
      const byId = new Map(menuRes.rows.map((row) => [row.itemId, row]));
      const unavailable: string[] = [];
      let missing = 0;
      for (const line of merged) {
        const item = byId.get(line.itemId);
        if (!item) missing += 1;
        else if (item.availability !== "available") unavailable.push(item.itemName);
      }
      if (missing > 0 || unavailable.length > 0) {
        const parts: string[] = [];
        if (unavailable.length > 0) {
          parts.push(`${unavailable.join(", ")} ${unavailable.length > 1 ? "are" : "is"} out of stock`);
        }
        if (missing > 0) parts.push("some items are no longer on the menu");
        throw new HttpError(
          409,
          `Your cart needs a quick update: ${parts.join(" and ")}. Please review your cart and try again.`,
          { code: "ITEMS_UNAVAILABLE" }
        );
      }

      let subtotal = 0;
      const lines = merged.map((line) => {
        const item = byId.get(line.itemId)!;
        const lineTotal = round2(item.price * line.quantity);
        subtotal = round2(subtotal + lineTotal);
        return {
          itemId: item.itemId,
          itemName: item.itemName,
          isVeg: item.isVeg,
          unitPrice: item.price,
          quantity: line.quantity,
          lineTotal,
        };
      });
      const deliveryFee = Number(restaurant.deliveryFee);
      const tax = round2(subtotal * TAX_RATE);
      const total = round2(subtotal + deliveryFee + tax);

      // Validate the cart before "charging" the card, so a declined payment
      // never leaves a half-created order behind (the transaction rolls back).
      let paymentStatus: "paid" | "pending" = "pending";
      if (payment.method === "card") {
        if (!payment.card) throw new HttpError(400, "Enter your card details to pay by card.");
        authoriseCard(payment.card);
        paymentStatus = "paid";
      }

      const fullAddress = `${delivery.address}${delivery.landmark ? `, ${delivery.landmark}` : ""}, ${delivery.city} - ${delivery.pincode}`;

      let orderId = 0;
      let orderCode = "";
      for (let attempt = 0; attempt < 5; attempt++) {
        orderCode = makeOrderCode();
        try {
          const inserted = await client.query<{ orderId: number }>(
            `INSERT INTO orders
               (order_code, user_id, restaurant_id, subtotal, delivery_fee, tax, total_amount, status,
                payment_method, payment_status, delivery_name, delivery_phone, delivery_address, delivery_notes)
             VALUES ($1,$2,$3,$4,$5,$6,$7,'placed',$8,$9,$10,$11,$12,$13)
             RETURNING order_id AS "orderId"`,
            [
              orderCode,
              user.userId,
              restaurantId,
              subtotal,
              deliveryFee,
              tax,
              total,
              payment.method,
              paymentStatus,
              delivery.name,
              delivery.phone,
              fullAddress,
              delivery.notes ? delivery.notes : null,
            ]
          );
          orderId = inserted.rows[0].orderId;
          break;
        } catch (error) {
          if ((error as { code?: string }).code === "23505" && attempt < 4) continue;
          throw error;
        }
      }
      if (!orderId) throw new Error("Could not allocate an order code");

      for (const line of lines) {
        await client.query(
          `INSERT INTO order_items (order_id, item_id, item_name, is_veg, unit_price, quantity, line_total)
           VALUES ($1,$2,$3,$4,$5,$6,$7)`,
          [orderId, line.itemId, line.itemName, line.isVeg, line.unitPrice, line.quantity, line.lineTotal]
        );
      }

      return {
        orderId,
        orderCode,
        total,
        subtotal,
        deliveryFee,
        tax,
        paymentMethod: payment.method,
        paymentStatus,
      };
    });

    return ok(result, 201);
  } catch (error) {
    if (error instanceof HttpError) return fail(error.message, error.status, error.extra);
    console.error("Order creation failed:", error);
    return fail("We couldn't place your order right now. Please try again in a moment.", 500);
  }
}
