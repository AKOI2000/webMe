import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CircleCheck, Clock, Globe, LaptopMinimal, Settings } from "lucide-react";
import { requireSession } from "@/lib/session";
import { getWebsiteForUser } from "@/lib/websites";
import Breadcrumbs from "../Breadcrumbs";
import CopyButton from "./CopyButton";
import InstallGuide from "./InstallGuide";
import styles from "../websites.module.scss";

export const metadata = { title: "Website · Analytics" };

const ENVIRONMENT_COPY = {
  production: {
    title: "Production",
    body: "Use on your live site. These visits appear in your reports.",
    chip: "In reports",
    Icon: Globe,
  },
  development: {
    title: "Development",
    body: "Use on localhost and preview builds. Kept apart from live reports.",
    chip: "Kept apart",
    Icon: LaptopMinimal,
  },
};

export default function WebsitePage({ params, searchParams }) {
  return (
    <main className={styles.page}>
      <Suspense fallback={<PageSkeleton />}>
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
      <Breadcrumbs items={[{ href: "/dashboard", label: "Websites" }, { label: website.name }]} />

      {query?.created === "1" && (
        <p className={styles.success} role="status">
          <CircleCheck aria-hidden="true" />
          {website.domain} is added. Copy a key below to connect it.
        </p>
      )}

      <header className={styles.header}>
        <div className={styles.titleRow}>
          <h1 className={styles.title}>{website.name}</h1>
          <Link href={`/dashboard/websites/${website.id}/settings`} className={styles.secondary}>
            <Settings aria-hidden="true" />
            Settings
          </Link>
        </div>
        <dl className={styles.meta}>
          <div className={styles.metaItem}>
            <dt>
              <Globe aria-hidden="true" />
              <span className={styles.srOnly}>Domain</span>
            </dt>
            <dd>{website.domain}</dd>
          </div>
          <div className={styles.metaItem}>
            <dt>
              <Clock aria-hidden="true" />
              <span className={styles.srOnly}>Reports in</span>
            </dt>
            <dd>Reports in {website.timezone.replaceAll("_", " ")}</dd>
          </div>
        </dl>
      </header>

      <section className={styles.section} aria-labelledby="keys-heading">
        <div className={styles.sectionHead}>
          <h2 id="keys-heading" className={styles.sectionTitle}>Site keys</h2>
          <p className={styles.hint}>
            Keys are public: they only allow sending visits for this site, from its domain.
          </p>
        </div>

        <ul className={styles.ledger}>
          {website.environments.map((env) => {
            const copy = ENVIRONMENT_COPY[env.kind];
            const key = env.siteKeys[0]?.key;
            return (
              <li key={env.id} className={styles.ledgerRow}>
                <div className={styles.envInfo}>
                  <span className={styles.envIcon} aria-hidden="true">
                    <copy.Icon />
                  </span>
                  <div className={styles.envText}>
                    <h3 className={styles.envTitle}>
                      {copy.title}
                      <span className={styles.chip} data-kind={env.kind}>{copy.chip}</span>
                    </h3>
                    <p className={styles.hint}>{copy.body}</p>
                  </div>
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

      <InstallGuide ingestUrl={ingestUrl()} keys={keysByKind(website.environments)} />
    </>
  );
}

/** Where the tracking script is served: the ingestion Worker (INGEST_URL in .env). */
function ingestUrl() {
  return (process.env.INGEST_URL || "http://localhost:8787").replace(/\/+$/, "");
}

function keysByKind(environments) {
  return Object.fromEntries(environments.map((env) => [env.kind, env.siteKeys[0]?.key]).filter(([, key]) => key));
}

function PageSkeleton() {
  return (
    <div className={styles.skeletonWrap} aria-busy="true" aria-label="Loading website">
      <div className={styles.skeletonLine} />
      <div className={styles.skeletonHead} />
      <div className={styles.skeletonBlock} />
    </div>
  );
}
