import { NextResponse } from "next/server";
import { getSessionCookie } from "better-auth/cookies";
import { isAdmin } from "@/lib/admin-access";

/**
 * Optimistic auth check: visitors without a session cookie are sent straight
 * to sign-in (a real 307 instead of a mid-stream redirect).
 * The cookie is NOT validated here. Pages still verify the session on the
 * server (lib/session.js), so an expired cookie falls through to that check.
 * (We deliberately don't redirect signed-in users away from /sign-in based on
 * the cookie alone: an expired cookie would cause a redirect loop.)
 */
export async function proxy(request) {
  if (!getSessionCookie(request)) {
    return NextResponse.redirect(new URL("/sign-in", request.url));
  }
  // Admin pages: checked here, fully, before anything is sent. Pages stream a
  // static shell first, so a check inside them would come too late to send a
  // 404. Anyone else gets the ordinary not-found page, as if it didn't exist.
  if (request.nextUrl.pathname.startsWith("/dashboard/admin")) {
    // Asks Better Auth over HTTP, so this file doesn't bundle the database client.
    const session = await fetch(new URL("/api/auth/get-session", request.url), {
      headers: { cookie: request.headers.get("cookie") ?? "" },
      cache: "no-store",
    })
      .then((res) => (res.ok ? res.json() : null))
      .catch(() => null);
    if (!isAdmin(session?.user)) return NextResponse.rewrite(new URL("/_not-found-admin", request.url));
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/dashboard/:path*"],
};
