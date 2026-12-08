import { Suspense } from "react";
import PublicNav from "../_public/PublicNav";
import styles from "./auth.module.scss";

// Sample of what the dashboard's live view shows. Static on purpose.
const SAMPLE_VISITS = [
  { path: "/pricing", source: "Google", when: "now" },
  { path: "/docs/install", source: "GitHub", when: "12s" },
  { path: "/blog/cookieless", source: "Direct", when: "40s" },
  { path: "/", source: "Hacker News", when: "1m" },
];

export default function AuthLayout({ children }) {
  return (
    <div className={styles.shell}>
      <main className={styles.formSide}>
        <Suspense fallback={null}>
          <PublicNav variant="auth" sticky={false} />
        </Suspense>
        {children}
      </main>

      <aside className={styles.showcase} aria-label="Product preview">
        <div className={styles.showcaseInner}>
          <h2 className={styles.showcaseTitle}>
            Know who visits.
            <br />
            Without knowing who they are.
          </h2>
          <p className={styles.showcaseText}>
            Visits are counted with a hash that resets every day. No cookies by
            default, and IP addresses are never stored.
          </p>

          <div className={styles.feed}>
            <p className={styles.feedHead}>
              <span>Right now</span>
              <span className={styles.feedCount}>
                <strong>{SAMPLE_VISITS.length}</strong> visitors
              </span>
            </p>
            <ul aria-label="Example of live visits">
              {SAMPLE_VISITS.map((visit) => (
                <li key={visit.path} className={styles.feedRow}>
                  <span className={styles.feedPath}>{visit.path}</span>
                  <span className={styles.feedSource}>{visit.source}</span>
                  <span className={styles.feedWhen}>{visit.when}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </aside>
    </div>
  );
}
