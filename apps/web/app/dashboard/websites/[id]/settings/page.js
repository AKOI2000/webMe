import { Suspense } from "react";
import { notFound } from "next/navigation";
import { WEBSITE_LIMITS } from "@whoslooking/schema";
import { requireSession } from "@/lib/session";
import { getWebsiteForUser, getWebsiteRole } from "@/lib/websites";
import { timezoneOptions } from "@/lib/timezones";
import { updateWebsiteAction, deleteWebsiteAction, clearWebsiteDataAction } from "../../actions";
import WebsiteHeader from "../WebsiteHeader";
import SettingsForm from "./SettingsForm";
import DeleteWebsite from "./DeleteWebsite";
import ClearData from "./ClearData";
import styles from "../../websites.module.scss";

export const metadata = { title: "Website settings" };

export default function SettingsPage({ params }) {
  return (
    <main className={styles.page}>
      <Suspense fallback={<div className={styles.skeletonBlock} aria-busy="true" aria-label="Loading settings" />}>
        <SettingsContent params={params} />
      </Suspense>
    </main>
  );
}

async function SettingsContent({ params }) {
  const [{ id }, { user }] = await Promise.all([params, requireSession()]);
  const [website, role] = await Promise.all([getWebsiteForUser(user.id, id), getWebsiteRole(user.id, id)]);
  if (!website) notFound();

  const initial = {
    name: website.name,
    domain: website.domain,
    timezone: website.timezone,
    allowedHostnames: website.allowedHostnames.join("\n"),
    keepQueryParams: website.keepQueryParams.join("\n"),
    identifiedMode: website.identifiedMode ? "on" : "",
  };

  return (
    <>
      <WebsiteHeader website={website} current="settings" />

      <SettingsForm
        action={updateWebsiteAction.bind(null, website.id)}
        initial={initial}
        timezones={timezoneOptions()}
        retentionDays={WEBSITE_LIMITS.retentionDays}
      />

      <ClearData action={clearWebsiteDataAction.bind(null, website.id)} domain={website.domain} canDelete={role === "owner"} />

      <DeleteWebsite
        action={deleteWebsiteAction.bind(null, website.id)}
        domain={website.domain}
        canDelete={role === "owner"}
      />
    </>
  );
}
