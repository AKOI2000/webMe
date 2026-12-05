import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChartColumn, CircleCheck, Globe, LaptopMinimal } from "lucide-react";
import { requireSession } from "@/lib/session";
import { getWebsiteForUser } from "@/lib/websites";
import { ingestUrl, keysByKind } from "@/lib/install";
import { getEventStatus } from "@/lib/reports";
import WaitingForFirstVisit from "../_reports/WaitingForFirstVisit";
import WebsiteHeader from "../WebsiteHeader";
import CopyButton from "../CopyButton";
import InstallGuide from "../InstallGuide";
import styles from "../../websites.module.scss";

export const metadata = { title: "Install" };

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

export default function InstallPage({ params, searchParams }) {
  return (
    <main className={styles.page}>
      <Suspense fallback={<PageSkeleton />}>
        <InstallContent params={params} searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function InstallContent({ params, searchParams }) {
  const [{ id }, query, { user }] = await Promise.all([params, searchParams, requireSession()]);
  const website = await getWebsiteForUser(user.id, id);
  if (!website) notFound();
  const status = await getEventStatus(website.id);
  const connected = Boolean(status.production || status.development);

  return (
    <>
      <WebsiteHeader website={website} current="install" />

      {query?.created === "1" && (
        <p className={styles.success} role="status">
          <CircleCheck aria-hidden="true" />
          {website.domain} is added. Copy a key below to connect it.
        </p>
      )}

      {connected ? (
        <p className={styles.success} role="status">
          <ChartColumn aria-hidden="true" />
          <span>
            Visits are arriving from {website.domain}. <Link href={`/dashboard/websites/${website.id}`}>Open reports</Link>
          </span>
        </p>
      ) : (
        <WaitingForFirstVisit websiteId={website.id}>Waiting for your first visit. This page updates by itself when it arrives.</WaitingForFirstVisit>
      )}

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

function PageSkeleton() {
  return (
    <div className={styles.skeletonWrap} aria-busy="true" aria-label="Loading website">
      <div className={styles.skeletonLine} />
      <div className={styles.skeletonHead} />
      <div className={styles.skeletonBlock} />
    </div>
  );
}
