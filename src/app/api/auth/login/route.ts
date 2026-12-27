import { z } from "zod";
import { query } from "@/lib/db";
import { createSessionToken, SESSION_COOKIE, sessionCookieOptions, verifyPassword } from "@/lib/auth";
import { fail, ok, readJson } from "@/lib/api";

const schema = z.object({
  email: z.string().trim().toLowerCase().min(1, "Enter your email address.").max(120),
  password: z.string().min(1, "Enter your password.").max(72),
});

export async function POST(request: Request) {
  const parsed = schema.safeParse(await readJson(request));
  if (!parsed.success) {
    return fail(parsed.error.issues[0]?.message ?? "Please check your details.", 400);
  }
  const { email, password } = parsed.data;

  try {
    const rows = await query<{ userId: number; name: string; email: string; role: string; passwordHash: string }>(
      `SELECT user_id AS "userId", name, email, role, password_hash AS "passwordHash"
       FROM users WHERE email = $1 LIMIT 1`,
      [email]
    );
    const user = rows[0];
    if (!user) {
      return fail("Incorrect email or password. Please try again.", 401);
    }
    const valid = await verifyPassword(password, user.passwordHash);
    if (!valid) {
      return fail("Incorrect email or password. Please try again.", 401);
    }

    const token = await createSessionToken(user.userId);
    const response = ok({
      user: { userId: user.userId, name: user.name, email: user.email, role: user.role },
    });
    response.cookies.set(SESSION_COOKIE, token, sessionCookieOptions());
    return response;
  } catch (error) {
    console.error("Login failed:", error);
    return fail("We couldn't log you in right now. Please try again.", 500);
  }
}
