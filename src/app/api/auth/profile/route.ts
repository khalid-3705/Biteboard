import { z } from "zod";
import { query } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";
import { fail, ok, readJson } from "@/lib/api";

const schema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Please enter your name (at least 2 characters).")
    .max(60, "That name is too long."),
});

export async function PATCH(request: Request) {
  const user = await getSessionUser();
  if (!user) return fail("Please log in to update your profile.", 401);

  const parsed = schema.safeParse(await readJson(request));
  if (!parsed.success) {
    return fail(parsed.error.issues[0]?.message ?? "Please check your details.", 400);
  }

  try {
    const rows = await query<{ userId: number; name: string; email: string; role: string }>(
      `UPDATE users SET name = $1 WHERE user_id = $2
       RETURNING user_id AS "userId", name, email, role`,
      [parsed.data.name, user.userId]
    );
    return ok({ user: rows[0] });
  } catch (error) {
    console.error("Profile update failed:", error);
    return fail("We couldn't update your profile right now. Please try again.", 500);
  }
}
