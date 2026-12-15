import { NextResponse, type NextRequest } from "next/server";

/**
 * Optimistic first gate: sends visitors without a session cookie to the login page before any
 * admin page renders. It only checks that a cookie exists. The real authorisation (valid token,
 * active admin) happens server-side in `requireAdmin()` / `assertAdmin()`.
 */
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (pathname === "/admin/login") return NextResponse.next();
  const hasSession = request.cookies.has("authjs.session-token") || request.cookies.has("__Secure-authjs.session-token");
  if (!hasSession) {
    const url = new URL("/admin/login", request.url);
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = { matcher: ["/admin/:path*"] };
