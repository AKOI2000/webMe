import { Suspense } from "react";
import Link from "next/link";
import { requireSession } from "@/lib/session";
import { listWebsites } from "@/lib/websites";
import SignOutButton from "./SignOutButton";
import styles from "./dashboard.module.scss";

export const metadata = { title: "Dashboard · Analytics" };

// Placeholder dashboard: lists websites. The real dashboard UI comes next.
export default function DashboardPage() {
  return (
    <main className={styles.page}>
      <Suspense fallback={<div className={styles.skeleton} />}>
        <DashboardContent />
      </Suspense>
    </main>
  );
}

async function DashboardContent() {
  const { user } = await requireSession();
  const websites = await listWebsites(user.id);

  return (
    <>
      <header className={styles.header}>
        <div>
          <h1 className={styles.title}>Hi, {user.name.split(" ")[0]}</h1>
          <p className={styles.muted}>{user.email}</p>
        </div>
        <SignOutButton className={styles.button} />
      </header>

      {websites.length === 0 ? (
        <section className={styles.empty}>
          <h2 className={styles.cardTitle}>Add your first website</h2>
          <p className={styles.muted}>
            You&apos;ll get a key for your live site and one for local development.
          </p>
          <Link href="/dashboard/websites/new" className={styles.primary}>
            Add website
          </Link>
        </section>
      ) : (
        <section className={styles.websites} aria-labelledby="websites-heading">
          <div className={styles.sectionHead}>
            <h2 id="websites-heading" className={styles.cardTitle}>Websites</h2>
            <Link href="/dashboard/websites/new" className={styles.button}>
              Add website
            </Link>
          </div>
          <ul className={styles.siteList}>
            {websites.map((site) => (
              <li key={site.id}>
                <Link href={`/dashboard/websites/${site.id}`} className={styles.siteRow}>
                  <span className={styles.siteName}>{site.name}</span>
                  <span className={styles.muted}>{site.domain}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
