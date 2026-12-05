import "server-only";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";

/** Current session or null. Reads request headers, so call it inside <Suspense>. */
export async function getSession() {
  return auth.api.getSession({ headers: await headers() });
}

/** Current session, or redirect to sign-in. */
export async function requireSession() {
  const session = await getSession();
  if (!session) redirect("/sign-in");
  return session;
}
