import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { WEBSITE_LIMITS } from "@repo/schema";
import { requireSession } from "@/lib/session";
import { getWebsiteForUser, getWebsiteRole } from "@/lib/websites";
import { timezoneOptions } from "@/lib/timezones";
import { updateWebsiteAction, deleteWebsiteAction } from "../../actions";
import SettingsForm from "./SettingsForm";
import DeleteWebsite from "./DeleteWebsite";
import styles from "../../websites.module.scss";

export const metadata = { title: "Website settings · Analytics" };

export default function SettingsPage({ params }) {
  return (
    <main className={styles.page}>
      <Suspense fallback={<div className={styles.skeleton} />}>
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
      <Link href={`/dashboard/websites/${website.id}`} className={styles.back}>
        Back to {website.name}
      </Link>
      <header className={styles.header}>
        <h1 className={styles.title}>Settings</h1>
        <p className={styles.lead}>{website.domain}</p>
      </header>

      <SettingsForm
        action={updateWebsiteAction.bind(null, website.id)}
        initial={initial}
        timezones={timezoneOptions()}
        retentionDays={WEBSITE_LIMITS.retentionDays}
      />

      <DeleteWebsite
        action={deleteWebsiteAction.bind(null, website.id)}
        domain={website.domain}
        canDelete={role === "owner"}
      />
    </>
  );
}
