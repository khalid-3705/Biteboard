import { z } from "zod";
import { getCartValidationData } from "@/lib/queries";
import { fail, ok, readJson } from "@/lib/api";

const schema = z.object({
  restaurantId: z.number().int().positive(),
  items: z
    .array(z.object({ itemId: z.number().int().positive(), quantity: z.number().int().min(1).max(99) }))
    .max(50)
    .optional(),
});

/** Returns live prices, availability and restaurant status for a client cart. */
export async function POST(request: Request) {
  const parsed = schema.safeParse(await readJson(request));
  if (!parsed.success) return fail("Invalid cart.", 400);

  try {
    const data = await getCartValidationData(parsed.data.restaurantId);
    if (!data) return fail("That restaurant is no longer available on BiteBoard.", 404);
    return ok(data);
  } catch (error) {
    console.error("Cart validation failed:", error);
    return fail("We couldn't refresh your cart right now.", 500);
  }
}
