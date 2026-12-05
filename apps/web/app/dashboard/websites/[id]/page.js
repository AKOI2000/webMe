import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireSession } from "@/lib/session";
import { getWebsiteForUser } from "@/lib/websites";
import CopyButton from "./CopyButton";
import styles from "../websites.module.scss";

export const metadata = { title: "Website · Analytics" };

const ENVIRONMENT_COPY = {
  production: {
    title: "Production",
    body: "Use on your live site. These visits appear in your reports.",
  },
  development: {
    title: "Development",
    body: "Use on localhost and preview builds. Kept apart from live reports.",
  },
};

export default function WebsitePage({ params, searchParams }) {
  return (
    <main className={styles.page}>
      <Link href="/dashboard" className={styles.back}>
        Back to dashboard
      </Link>
      <Suspense fallback={<div className={styles.skeleton} />}>
        <WebsiteContent params={params} searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function WebsiteContent({ params, searchParams }) {
  const [{ id }, query, { user }] = await Promise.all([params, searchParams, requireSession()]);
  const website = await getWebsiteForUser(user.id, id);
  if (!website) notFound();

  return (
    <>
      <header className={styles.header}>
        {query?.created === "1" && (
          <p className={styles.success} role="status">
            {website.domain} is added. Copy a key below to connect it.
          </p>
        )}
        <div className={styles.titleRow}>
          <h1 className={styles.title}>{website.name}</h1>
          <Link href={`/dashboard/websites/${website.id}/settings`} className={styles.secondary}>
            Settings
          </Link>
        </div>
        <p className={styles.lead}>
          {website.domain}, reports in {website.timezone.replaceAll("_", " ")}
        </p>
      </header>

      <section className={styles.keys} aria-labelledby="keys-heading">
        <div className={styles.keysIntro}>
          <h2 id="keys-heading" className={styles.sectionTitle}>Site keys</h2>
          <p className={styles.hint}>
            Keys are public: they only allow sending visits for this site, from its domain. The
            tracking script that uses them comes next.
          </p>
        </div>

        <ul className={styles.envList}>
          {website.environments.map((env) => {
            const copy = ENVIRONMENT_COPY[env.kind];
            const key = env.siteKeys[0]?.key;
            return (
              <li key={env.id} className={styles.env}>
                <div>
                  <h3 className={styles.envTitle}>{copy.title}</h3>
                  <p className={styles.hint}>{copy.body}</p>
                </div>
                {key ? (
                  <div className={styles.keyRow}>
                    <code className={styles.key}>{key}</code>
                    <CopyButton value={key} label={`Copy ${copy.title.toLowerCase()} key`} />
                  </div>
                ) : (
                  <p className={styles.hint}>No active key.</p>
                )}
              </li>
            );
          })}
        </ul>
      </section>
    </>
  );
}
