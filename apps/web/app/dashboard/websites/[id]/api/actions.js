"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import { ApiKeyError, createApiKey, revokeApiKey } from "@/lib/api-keys";

// Server Actions are public endpoints: the session and membership are checked
// in lib/api-keys.js, never trusted from the form.

/** Bound to the website id. Returns the new key once; it's never readable again. */
export async function createApiKeyAction(websiteId, _prev, formData) {
  const session = await getSession();
  if (!session) redirect("/sign-in");
  const name = String(formData.get("name") ?? "");
  try {
    const key = await createApiKey(session.user.id, websiteId, name);
    revalidatePath(`/dashboard/websites/${websiteId}/api`);
    return { created: { key, name: name.trim() }, errors: {}, values: {} };
  } catch (error) {
    if (error instanceof ApiKeyError) return { errors: { [error.field]: error.message }, values: { name } };
    console.error("createApiKey failed", error);
    return { errors: { form: "Couldn't create the key. Try again." }, values: { name } };
  }
}

/** Bound to the website id and key id. */
export async function revokeApiKeyAction(websiteId, keyId) {
  const session = await getSession();
  if (!session) redirect("/sign-in");
  try {
    await revokeApiKey(session.user.id, websiteId, keyId);
  } catch (error) {
    if (error instanceof ApiKeyError) return { error: error.message };
    console.error("revokeApiKey failed", error);
    return { error: "Couldn't revoke the key. Try again." };
  }
  revalidatePath(`/dashboard/websites/${websiteId}/api`);
  return { error: "" };
}
