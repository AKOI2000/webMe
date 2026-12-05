"use client";

import { useEffect, useState } from "react";
import { formatCount } from "@/lib/format";
import styles from "./reports.module.scss";

const EVERY = 15_000;

/**
 * Real-time, from raw events: refreshes every 15 seconds while the tab is
 * visible, and straight away when you come back to it.
 */
export default function LivePanel({ websiteId, env, initial }) {
  const [data, setData] = useState(initial);
  const [updatedAt, setUpdatedAt] = useState(null);

  useEffect(() => {
    let timer;
    let controller;
    async function refresh() {
      clearTimeout(timer);
      if (document.visibilityState !== "visible") return;
      controller?.abort();
      controller = new AbortController();
      try {
        const res = await fetch(`/api/websites/${websiteId}/live?env=${env}`, { signal: controller.signal, cache: "no-store" });
        if (res.ok) {
          setData(await res.json());
          setUpdatedAt(new Date());
        }
      } catch {
        // offline or aborted: keep the last numbers
      }
      timer = setTimeout(refresh, EVERY);
    }
    timer = setTimeout(refresh, EVERY);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      clearTimeout(timer);
      controller?.abort();
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [websiteId, env]);

  const max = Math.max(1, ...data.pages.map((p) => p.value));

  return (
    <section className={styles.panel} aria-labelledby="live-title">
      <div className={styles.panelHead}>
        <h2 id="live-title" className={styles.panelTitle}>Right now</h2>
        <span className={styles.panelNote}>
          {updatedAt ? `Updated ${updatedAt.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" })}` : "Updates every 15 seconds"}
        </span>
      </div>
      <p className={styles.liveCount}>
        <strong>{formatCount(data.visitors)}</strong>
        <span>{data.visitors === 1 ? "visitor" : "visitors"} in the last 5 minutes</span>
      </p>
      {data.pages.length ? (
        <table className={styles.rank}>
          <thead>
            <tr>
              <th scope="col">Pages, last 30 minutes</th>
              <th scope="col">Views</th>
            </tr>
          </thead>
          <tbody>
            {data.pages.map((row) => (
              <tr key={row.label} style={{ "--share": row.value / max }}>
                <th scope="row" title={row.label}>
                  <span>{row.label}</span>
                </th>
                <td>{formatCount(row.value)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <p className={styles.empty}>No page views in the last 30 minutes.</p>
      )}
    </section>
  );
}
