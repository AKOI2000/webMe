import { NextResponse } from "next/server";
import { getSessionCookie } from "better-auth/cookies";

/**
 * Optimistic auth check: visitors without a session cookie are sent straight
 * to sign-in (a real 307 instead of a mid-stream redirect).
 * The cookie is NOT validated here. Pages still verify the session on the
 * server (lib/session.js), so an expired cookie falls through to that check.
 * (We deliberately don't redirect signed-in users away from /sign-in based on
 * the cookie alone: an expired cookie would cause a redirect loop.)
 */
export function proxy(request) {
  if (!getSessionCookie(request)) {
    return NextResponse.redirect(new URL("/sign-in", request.url));
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/dashboard/:path*"],
};
