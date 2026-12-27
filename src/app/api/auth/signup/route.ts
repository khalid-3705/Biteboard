import { z } from "zod";
import { query } from "@/lib/db";
import { createSessionToken, hashPassword, SESSION_COOKIE, sessionCookieOptions } from "@/lib/auth";
import { fail, ok, readJson } from "@/lib/api";

const schema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Please enter your name (at least 2 characters).")
    .max(60, "That name is too long."),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .max(120, "That email is too long.")
    .refine((v) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v), "Please enter a valid email address."),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters long.")
    .max(72, "Password must be 72 characters or fewer."),
});

export async function POST(request: Request) {
  const parsed = schema.safeParse(await readJson(request));
  if (!parsed.success) {
    return fail(parsed.error.issues[0]?.message ?? "Please check your details.", 400);
  }
  const { name, email, password } = parsed.data;

  try {
    const existing = await query<{ userId: number }>(
      'SELECT user_id AS "userId" FROM users WHERE email = $1',
      [email]
    );
    if (existing.length > 0) {
      return fail("An account with this email already exists. Try logging in instead.", 409);
    }

    const passwordHash = await hashPassword(password);
    const inserted = await query<{ userId: number; name: string; email: string; role: string }>(
      `INSERT INTO users (name, email, password_hash)
       VALUES ($1, $2, $3)
       RETURNING user_id AS "userId", name, email, role`,
      [name, email, passwordHash]
    );
    const user = inserted[0];
    const token = await createSessionToken(user.userId);
    const response = ok({ user }, 201);
    response.cookies.set(SESSION_COOKIE, token, sessionCookieOptions());
    return response;
  } catch (error) {
    const code = (error as { code?: string }).code;
    if (code === "23505") {
      return fail("An account with this email already exists. Try logging in instead.", 409);
    }
    console.error("Signup failed:", error);
    return fail("We couldn't create your account right now. Please try again.", 500);
  }
}
