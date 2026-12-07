"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { RefreshCw } from "lucide-react";
import styles from "./reports.module.scss";

const MIN = 60 * 1000;
const POLL = 30 * 1000;

function ago(ms) {
  const minutes = Math.floor(ms / MIN);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 48) return `${hours} h ago`;
  return `${Math.floor(hours / 24)} days ago`;
}

/**
 * How fresh the reports are, next to the filters. Reports come from rollups
 * rebuilt every `every` minutes when there's something new; when a newer
 * rebuild lands, the page refreshes itself. With nothing waiting, they're up
 * to date however long ago the last rebuild was. Locally (no cron) it offers
 * "Rebuild now" instead.
 * @param {{ websiteId: string, rebuiltAt: string | null, waiting: boolean, serverNow: number, every: number, manual: boolean }} props
 */
export default function Freshness({ websiteId, rebuiltAt, waiting: initiallyWaiting, serverNow, every, manual }) {
  const router = useRouter();
  const [now, setNow] = useState(serverNow);
  // New events since the last rebuild (polled: a visit can arrive while the page is open).
  const [polledWaiting, setPolledWaiting] = useState(null);
  const waiting = polledWaiting ?? initiallyWaiting;
  const [building, setBuilding] = useState(false);
  const [error, setError] = useState("");
  const [refreshing, startRefresh] = useTransition();

  // Tick the "x min ago", and pick up the cron's rebuilds.
  useEffect(() => {
    let timer;
    let controller;
    async function tick() {
      clearTimeout(timer);
      setNow(Date.now());
      if (document.visibilityState === "visible") {
        controller?.abort();
        controller = new AbortController();
        try {
          const res = await fetch(`/api/websites/${websiteId}/rebuild`, { cache: "no-store", signal: controller.signal });
          const data = res.ok ? await res.json() : null;
          if (data?.rebuiltAt && data.rebuiltAt !== rebuiltAt) {
            setPolledWaiting(null); // the refreshed page brings its own
            startRefresh(() => router.refresh());
          } else if (data) setPolledWaiting(Boolean(data.waiting));
        } catch {
          // offline or aborted: try again next time
        }
      }
      timer = setTimeout(tick, POLL);
    }
    timer = setTimeout(tick, POLL);
    document.addEventListener("visibilitychange", tick);
    return () => {
      clearTimeout(timer);
      controller?.abort();
      document.removeEventListener("visibilitychange", tick);
    };
  }, [websiteId, rebuiltAt, router]);

  async function rebuild() {
    setBuilding(true);
    setError("");
    try {
      const res = await fetch(`/api/websites/${websiteId}/rebuild`, { method: "POST" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "The rebuild failed.");
      startRefresh(() => router.refresh());
    } catch (e) {
      setError(e.message);
    } finally {
      setBuilding(false);
    }
  }

  let text;
  if (!rebuiltAt) text = "Reports haven't been built yet.";
  else if (!waiting) text = "Up to date.";
  else {
    text = `Updated ${ago(now - Date.parse(rebuiltAt))}.`;
    if (!manual) {
      // The cron runs on the 10-minute marks.
      const left = Math.ceil((Math.ceil(now / (every * MIN)) * every * MIN - now) / MIN);
      text += left <= 1 ? " Next update in a minute." : ` Next update in about ${left} min.`;
    }
  }
  const busy = building || refreshing;

  return (
    <div className={styles.freshness}>
      <p className={styles.freshnessText}>
        {text}
        {manual && <span className={styles.freshnessNote}> Not automatic when running locally.</span>}
      </p>
      {manual && (
        <button type="button" className={styles.rebuild} onClick={rebuild} disabled={busy} aria-describedby={error ? "rebuild-error" : undefined}>
          <RefreshCw aria-hidden="true" data-spinning={busy || undefined} />
          {busy ? "Rebuilding…" : "Rebuild now"}
        </button>
      )}
      {error && (
        <p id="rebuild-error" className={styles.freshnessError} role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
