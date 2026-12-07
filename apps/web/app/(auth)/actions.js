"use server";

import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { isAdmin } from "@/lib/admin-access";

/**
 * Where to go after an email-and-password sign-in: admins (ADMIN_EMAILS, and a
 * confirmed email) to the admin dashboard, everyone else to their websites.
 * Social sign-in always goes to the websites.
 */
export async function afterSignInPath() {
  const session = await auth.api.getSession({ headers: await headers() });
  return isAdmin(session?.user) ? "/dashboard/admin" : "/dashboard";
}
