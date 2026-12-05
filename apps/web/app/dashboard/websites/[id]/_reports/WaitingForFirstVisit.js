"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import styles from "./reports.module.scss";

/**
 * Setup status for a website with no events yet. Checks every 5 seconds
 * (while the tab is visible) and refreshes the page when the first one lands.
 */
export default function WaitingForFirstVisit({ websiteId, children }) {
  const router = useRouter();

  useEffect(() => {
    let stopped = false;
    let timer;
    async function check() {
      if (document.visibilityState === "visible") {
        try {
          const res = await fetch(`/api/websites/${websiteId}/live`, { cache: "no-store" });
          if (res.ok && (await res.json()).hasEvents) {
            stopped = true;
            return router.refresh();
          }
        } catch {
          // offline: try again next time
        }
      }
      if (!stopped) timer = setTimeout(check, 5000);
    }
    timer = setTimeout(check, 5000);
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [websiteId, router]);

  return (
    <div className={styles.waiting} role="status">
      <span className={styles.waitingSpinner} aria-hidden="true" />
      <div className={styles.waitingText}>{children}</div>
    </div>
  );
}
