import { Suspense } from "react";
import Link from "next/link";
import Logo from "@/app/dashboard/Logo";
import { Sidebar, MobileNav, Pager } from "./DocsNav";
import OnThisPage from "./OnThisPage";
import PageEnter from "./PageEnter";
import styles from "./docs.module.scss";

export const metadata = {
  title: { default: "Docs", template: "%s · whosLooking docs" },
  description: "How to install whosLooking, track events, read your reports and use the stats API.",
};

// Runs before the page paints: hides the article so the entrance (PageEnter) can
// reveal it without a flash. Skipped under reduced motion; undone after 3s if
// the entrance never runs (scripts blocked or failed), so the text always shows.
const HIDE_BEFORE_ENTRANCE = `(function(){var s=document.currentScript.parentElement;if(matchMedia("(prefers-reduced-motion: reduce)").matches)return;s.setAttribute("data-motion","");setTimeout(function(){if(!window.__docsMotionReady)s.removeAttribute("data-motion")},3000)})();`;

// Public, like the home page: no session needed to read the docs.
export default function DocsLayout({ children }) {
  return (
    <div id="docs-shell" className={styles.shell} suppressHydrationWarning>
      <script dangerouslySetInnerHTML={{ __html: HIDE_BEFORE_ENTRANCE }} />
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
        <Suspense fallback={null}>
          <PageEnter shellId="docs-shell" />
        </Suspense>
      </div>
    </div>
  );
}
