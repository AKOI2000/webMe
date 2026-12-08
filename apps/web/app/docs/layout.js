import { Suspense } from "react";
import Link from "next/link";
import Logo from "@/app/dashboard/Logo";
import { Sidebar, MobileNav, Pager } from "./DocsNav";
import OnThisPage from "./OnThisPage";
import styles from "./docs.module.scss";

export const metadata = {
  title: { default: "Docs", template: "%s · whosLooking docs" },
  description: "How to install whosLooking, track events, read your reports and use the stats API.",
};

// Public, like the home page: no session needed to read the docs.
export default function DocsLayout({ children }) {
  return (
    <div className={styles.shell}>
      <header className={styles.bar}>
        <div className={styles.barInner}>
          <Link href="/" className={styles.brand} aria-label="whosLooking home">
            <Logo className={styles.logo} />
            <span>whosLooking</span>
          </Link>
          <Link href="/docs" className={styles.section}>
            Docs
          </Link>
          <Link href="/sign-in" className={styles.barLink}>
            Sign in
          </Link>
          <Link href="/dashboard" className={styles.barAction}>
            Open dashboard
          </Link>
        </div>
      </header>
      <div className={styles.body}>
        <Suspense fallback={<div className={styles.sidebar} />}>
          <Sidebar />
        </Suspense>
        <main className={styles.main}>
          <Suspense fallback={null}>
            <MobileNav />
          </Suspense>
          <article className={styles.article}>{children}</article>
          <Suspense fallback={null}>
            <Pager />
          </Suspense>
        </main>
        <Suspense fallback={null}>
          <OnThisPage />
        </Suspense>
      </div>
    </div>
  );
}
