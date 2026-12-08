import { Suspense } from "react";
import { WEBSITE_LIMITS } from "@whoslooking/schema";
import { requireSession } from "@/lib/session";
import { listWorkspaces } from "@/lib/websites";
import { timezoneOptions } from "@/lib/timezones";
import { AlertCircle, MailWarning } from "lucide-react";
import Breadcrumbs from "../Breadcrumbs";
import DocLink from "../../DocLink";
import NewWebsiteForm from "./NewWebsiteForm";
import styles from "../websites.module.scss";

export const metadata = { title: "Add website" };

export default function NewWebsitePage() {
  return (
    <main className={styles.page}>
      <Breadcrumbs items={[{ href: "/dashboard", label: "Websites" }, { label: "Add website" }]} />
      <header className={styles.header}>
        <h1 className={styles.title}>Add a website</h1>
        <p className={styles.lead}>
          You&apos;ll get two keys: one for your live site and one for local development, so test
          visits never mix with real ones.
        </p>
        <DocLink href="/docs/install/keys">About live and development keys</DocLink>
      </header>
      <Suspense fallback={<div className={styles.skeletonBlock} aria-busy="true" aria-label="Loading form" />}>
        <NewWebsiteContent />
      </Suspense>
    </main>
  );
}

async function NewWebsiteContent() {
  const { user } = await requireSession();
  if (!user.emailVerified) {
    return (
      <p className={styles.notice} role="status">
        <MailWarning aria-hidden="true" />
        <span>
          Confirm your email to add a website. Open the link we sent to <strong>{user.email}</strong>, or
          use Resend email in the banner above.
        </span>
      </p>
    );
  }
  const workspaces = await listWorkspaces(user.id);
  // Workspaces with room for another website.
  const open = workspaces
    .filter((w) => w._count.websites < WEBSITE_LIMITS.maxWebsitesPerWorkspace)
    .map((w) => ({ id: w.id, name: w.name }));

  if (open.length === 0) {
    return (
      <p className={styles.notice} role="status">
        <AlertCircle aria-hidden="true" />
        You&apos;ve reached the free plan&apos;s limit of {WEBSITE_LIMITS.maxWebsitesPerWorkspace}{" "}
        websites. Remove one from its settings to add another.
      </p>
    );
  }

  return <NewWebsiteForm workspaces={open} timezones={timezoneOptions()} />;
}
