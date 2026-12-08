import { Suspense } from "react";
import Link from "next/link";
import { ChevronRight, CircleCheck, Globe, Plus } from "lucide-react";
import { requireSession } from "@/lib/session";
import { listWebsites } from "@/lib/websites";
import { getUsageForUser } from "@/lib/usage";
import UsageMeter from "./UsageMeter";
import DocLink from "./DocLink";
import styles from "./dashboard.module.scss";

export const metadata = { title: "Websites" };

export default function DashboardPage({ searchParams }) {
  return (
    <main className={styles.page}>
      <Suspense fallback={<ListSkeleton />}>
        <DashboardContent searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function DashboardContent({ searchParams }) {
  const [{ user }, query] = await Promise.all([requireSession(), searchParams]);
  const [websites, usage] = await Promise.all([listWebsites(user.id), getUsageForUser(user.id)]);

  return (
    <>
      <header className={styles.header}>
        <div className={styles.headText}>
          <h1 className={styles.title}>Websites</h1>
          {websites.length > 0 && (
            <p className={styles.count}>
              <span className={styles.figure}>{websites.length}</span>{" "}
              {websites.length === 1 ? "website" : "websites"}
            </p>
          )}
          <DocLink href="/docs/quick-start">Quick start guide</DocLink>
        </div>
        {websites.length > 0 && (
          <Link href="/dashboard/websites/new" className={styles.primary}>
            <Plus aria-hidden="true" />
            Add website
          </Link>
        )}
      </header>

      {websites.length > 0 && <UsageMeter usage={usage} />}

      {query?.deleted === "1" && (
        <p className={styles.notice} role="status">
          <CircleCheck aria-hidden="true" />
          Website deleted.
        </p>
      )}

      {websites.length === 0 ? (
        <section className={styles.empty} aria-labelledby="empty-heading">
          <span className={styles.emptyIcon} aria-hidden="true">
            <Globe />
          </span>
          <h2 id="empty-heading" className={styles.emptyTitle}>Add your first website</h2>
          <p className={styles.emptyText}>
            You&apos;ll get a key for your live site and one for local development.
          </p>
          <Link href="/dashboard/websites/new" className={styles.primary}>
            <Plus aria-hidden="true" />
            Add website
          </Link>
        </section>
      ) : (
        <table className={styles.table}>
          <thead>
            <tr>
              <th scope="col">Name</th>
              <th scope="col" className={styles.colDomain}>Domain</th>
              <th scope="col" className={styles.colTimezone}>Timezone</th>
              <th scope="col" className={styles.colAdded}>Added</th>
              <th scope="col" className={styles.colGo}>
                <span className={styles.srOnly}>Open</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {websites.map((site) => (
              <tr key={site.id} className={styles.row}>
                <td>
                  <Link href={`/dashboard/websites/${site.id}`} className={styles.rowLink}>
                    <span className={styles.siteIcon} aria-hidden="true">
                      <Globe />
                    </span>
                    <span className={styles.siteText}>
                      <span className={styles.siteName}>{site.name}</span>
                      <span className={styles.siteDomainMobile}>{site.domain}</span>
                    </span>
                  </Link>
                </td>
                <td className={styles.colDomain}>{site.domain}</td>
                <td className={styles.colTimezone}>{site.timezone.replaceAll("_", " ")}</td>
                <td className={`${styles.colAdded} ${styles.figure}`}>
                  {site.createdAt.toLocaleDateString("en", {
                    day: "numeric",
                    month: "short",
                    year: "numeric",
                    timeZone: site.timezone,
                  })}
                </td>
                <td className={styles.colGo} aria-hidden="true">
                  <ChevronRight />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  );
}

function ListSkeleton() {
  return (
    <div className={styles.skeletonWrap} aria-busy="true" aria-label="Loading websites">
      <div className={styles.skeletonHead} />
      <div className={styles.skeletonRows} />
    </div>
  );
}
