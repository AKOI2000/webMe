"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { parseNewWebsite, parseWebsiteSettings } from "@whoslooking/schema";
import { getSession } from "@/lib/session";
import { createWebsite, updateWebsite, deleteWebsite, clearWebsiteData, WebsiteError } from "@/lib/websites";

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
  redirect(`/dashboard/websites/${website.id}/install?created=1`);
}

/**
 * Settings form action. Bound to the website id in the page:
 * updateWebsiteAction.bind(null, websiteId).
 */
export async function updateWebsiteAction(websiteId, _prevState, formData) {
  const values = {
    name: String(formData.get("name") ?? ""),
    domain: String(formData.get("domain") ?? ""),
    timezone: String(formData.get("timezone") ?? ""),
    allowedHostnames: String(formData.get("allowedHostnames") ?? ""),
    keepQueryParams: String(formData.get("keepQueryParams") ?? ""),
    identifiedMode: formData.get("identifiedMode") === "on" ? "on" : "",
  };

  const session = await getSession();
  if (!session) redirect("/sign-in");

  const parsed = parseWebsiteSettings(values);
  if (!parsed.ok) return { errors: parsed.errors, values, saved: false };

  try {
    await updateWebsite(session.user.id, websiteId, parsed.data);
  } catch (error) {
    if (error instanceof WebsiteError) return { errors: { [error.field]: error.message }, values, saved: false };
    console.error("updateWebsite failed", error);
    return { errors: { form: "Couldn't save the settings. Try again." }, values, saved: false };
  }

  // Show the cleaned-up values (normalised domain, deduped lists).
  const clean = {
    ...parsed.data,
    allowedHostnames: parsed.data.allowedHostnames.join("\n"),
    keepQueryParams: parsed.data.keepQueryParams.join("\n"),
    identifiedMode: parsed.data.identifiedMode ? "on" : "",
  };
  revalidatePath(`/dashboard/websites/${websiteId}`, "layout");
  return { errors: {}, values: clean, saved: true, savedAt: Date.now() };
}

/** Delete form action. Bound to the website id. */
export async function deleteWebsiteAction(websiteId, _prevState, formData) {
  const session = await getSession();
  if (!session) redirect("/sign-in");

  try {
    await deleteWebsite(session.user.id, websiteId, formData.get("confirm"));
  } catch (error) {
    if (error instanceof WebsiteError) return { errors: { [error.field]: error.message } };
    console.error("deleteWebsite failed", error);
    return { errors: { confirm: "Couldn't delete the website. Try again." } };
  }
  redirect("/dashboard?deleted=1");
}

/** "Delete collected data". Bound to the website id. */
export async function clearWebsiteDataAction(websiteId, _prevState, formData) {
  const session = await getSession();
  if (!session) redirect("/sign-in");
  const scope = String(formData.get("scope") ?? "");
  try {
    const { events } = await clearWebsiteData(session.user.id, websiteId, scope, formData.get("confirm"));
    revalidatePath(`/dashboard/websites/${websiteId}`, "layout");
    const which = scope === "all" ? "all" : scope;
    return { errors: {}, done: `Deleted ${which} data: ${events.toLocaleString("en-US")} events, with their visits and stats.` };
  } catch (error) {
    if (error instanceof WebsiteError) return { errors: { [error.field]: error.message } };
    console.error("clearWebsiteData failed", error);
    return { errors: { confirm: "Couldn't delete the data. Try again." } };
  }
}
