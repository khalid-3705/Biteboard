import { NextResponse, type NextRequest } from "next/server";

// Kept in sync with SESSION_COOKIE in src/lib/auth.ts. Defined locally so the
// proxy does not pull server-only modules (pg, bcrypt) into its bundle.
const SESSION_COOKIE = "bb_session";

/**
 * Optimistic auth gate: routes that always require a signed-in user redirect
 * to /login (preserving the intended destination). Real authorisation is
 * enforced again in every page and API route.
 */
export function proxy(request: NextRequest) {
  const token = request.cookies.get(SESSION_COOKIE)?.value;
  if (token) return NextResponse.next();

  const { pathname, search } = request.nextUrl;
  const loginUrl = new URL("/login", request.url);
  loginUrl.searchParams.set("next", pathname + search);
  return NextResponse.redirect(loginUrl);
}

export const config = {
  matcher: [
    "/account",
    "/account/:path*",
    "/orders",
    "/orders/:path*",
    "/checkout",
    "/checkout/:path*",
    "/admin",
    "/admin/:path*",
  ],
};
