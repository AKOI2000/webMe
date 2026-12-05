"use server";

import { redirect } from "next/navigation";
import { parseNewWebsite } from "@repo/schema";
import { getSession } from "@/lib/session";
import { createWebsite, WebsiteError } from "@/lib/websites";

/**
 * Server Action behind the "Add website" form (used with useActionState).
 * Server Actions are public endpoints, so the session and workspace
 * membership are checked here, not trusted from the form.
 *
 * @returns {Promise<{ errors: Record<string, string>, values: Record<string, string> }>}
 */
export async function createWebsiteAction(_prevState, formData) {
  const values = {
    name: String(formData.get("name") ?? ""),
    domain: String(formData.get("domain") ?? ""),
    timezone: String(formData.get("timezone") ?? ""),
  };

  const session = await getSession();
  if (!session) redirect("/sign-in");

  const parsed = parseNewWebsite(values);
  if (!parsed.ok) return { errors: parsed.errors, values };

  let website;
  try {
    website = await createWebsite(
      session.user.id,
      String(formData.get("workspaceId") ?? ""),
      parsed.data
    );
  } catch (error) {
    if (error instanceof WebsiteError) return { errors: { [error.field]: error.message }, values };
    console.error("createWebsite failed", error);
    return { errors: { form: "Couldn't save the website. Try again." }, values };
  }

  // redirect throws, so it stays outside the try block.
  redirect(`/dashboard/websites/${website.id}?created=1`);
}
