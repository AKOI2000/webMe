"use client";

import { useEffect, useRef, useState } from "react";
import { Pause, Play } from "lucide-react";
import styles from "./debug.module.scss";

const EVERY = 3000;
const KEEP = 100;

const REASONS = {
  domain_not_allowed: "Domain not allowed",
  revoked_key: "Revoked key",
  invalid_event: "Invalid event",
  bot: "Filtered as a bot",
  rate_limited: "Rate limited",
  over_limit: "Monthly limit reached",
};

const time = (iso) => new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });

function ago(iso, now) {
  const s = Math.max(0, Math.round((now - Date.parse(iso)) / 1000));
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  return `${Math.floor(s / 86400)} d ago`;
}

/**
 * Events as they arrive (polled every 3 seconds while the tab is visible), and
 * what the Worker turned away. Filters: debug events or all, environment.
 */
export default function DebugStream({ websiteId, initialEvents, initialRejections }) {
  const [events, setEvents] = useState(initialEvents);
  const [rejections, setRejections] = useState(initialRejections);
  const [debugOnly, setDebugOnly] = useState(true);
  const [env, setEnv] = useState("");
  const [paused, setPaused] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const lastId = useRef(initialEvents[0]?.id ?? "0");

  /** A filter change starts the list again; polling then fetches only newer events. */
  function refilter(apply) {
    lastId.current = "0";
    setEvents([]);
    apply();
  }

  useEffect(() => {
    let timer;
    let controller;
    async function poll() {
      clearTimeout(timer);
      if (!paused && document.visibilityState === "visible") {
        controller?.abort();
        controller = new AbortController();
        const params = new URLSearchParams({ after: lastId.current, debug: debugOnly ? "1" : "0" });
        if (env) params.set("env", env);
        try {
          const res = await fetch(`/api/websites/${websiteId}/debug?${params}`, { signal: controller.signal, cache: "no-store" });
          if (res.ok) {
            const data = await res.json();
            if (data.events.length) {
              lastId.current = data.events[0].id;
              setEvents((list) => [...data.events, ...list].slice(0, KEEP));
            }
            setRejections(data.rejections);
            setNow(Date.now());
          }
        } catch {
          // offline or aborted: try again next time
        }
      }
      timer = setTimeout(poll, EVERY);
    }
    poll();
    document.addEventListener("visibilitychange", poll);
    return () => {
      clearTimeout(timer);
      controller?.abort();
      document.removeEventListener("visibilitychange", poll);
    };
  }, [websiteId, debugOnly, env, paused]);

  return (
    <>
      <section className={styles.panel} aria-labelledby="stream-title">
        <div className={styles.head}>
          <div>
            <h2 id="stream-title" className={styles.title}>Incoming events</h2>
            <p className={styles.hint}>The last 24 hours, newest first. New ones appear within a few seconds of arriving.</p>
          </div>
          <div className={styles.controls}>
            <div className={styles.segmented} role="group" aria-label="Which events">
              <button type="button" className={styles.segment} aria-pressed={debugOnly} onClick={() => debugOnly || refilter(() => setDebugOnly(true))}>Debug</button>
              <button type="button" className={styles.segment} aria-pressed={!debugOnly} onClick={() => debugOnly && refilter(() => setDebugOnly(false))}>All</button>
            </div>
            <div className={styles.segmented} role="group" aria-label="Environment">
              {[["", "Both"], ["production", "Production"], ["development", "Development"]].map(([value, label]) => (
                <button key={value} type="button" className={styles.segment} aria-pressed={env === value} onClick={() => env !== value && refilter(() => setEnv(value))}>{label}</button>
              ))}
            </div>
            <button type="button" className={styles.pause} onClick={() => setPaused((p) => !p)} aria-pressed={paused}>
              {paused ? <Play aria-hidden="true" /> : <Pause aria-hidden="true" />}
              {paused ? "Resume" : "Pause"}
            </button>
          </div>
        </div>

        <p className={styles.srOnly} aria-live="polite">{events.length ? `${events.length} events listed` : ""}</p>

        {events.length ? (
          <ol className={styles.stream}>
            <li className={styles.streamHead} aria-hidden="true">
              <span>Time</span>
              <span>Event</span>
              <span>Page</span>
              <span>Environment</span>
              <span>Browser</span>
            </li>
            {events.map((e) => (
              <li key={e.id} className={styles.event}>
                <details>
                  <summary>
                    <span className={styles.time}>{time(e.receivedAt)}</span>
                    <span className={styles.what}>
                      {e.type === "pageview" ? "Page view" : <code>{e.name}</code>}
                      {e.debug && <span className={styles.flag}>debug</span>}
                    </span>
                    <span className={styles.page} title={`${e.hostname}${e.path}`}>{e.path}</span>
                    <span className={styles.env} data-kind={e.environment}>{e.environment === "production" ? "Production" : "Development"}</span>
                    <span className={styles.browser}>{[e.browser, e.os].filter(Boolean).join(" on ") || "Unknown"}</span>
                  </summary>
                  <dl className={styles.fields}>
                    <Field label="Received">{new Date(e.receivedAt).toLocaleString()}</Field>
                    <Field label="Page">{`${e.hostname}${e.path}${e.query ? `?${e.query}` : ""}`}</Field>
                    {e.title && <Field label="Title">{e.title}</Field>}
                    <Field label="Referrer">{e.referrerHost ?? "None (direct or same site)"}</Field>
                    {(e.utmSource || e.utmMedium || e.utmCampaign || e.ref) && (
                      <Field label="Campaign">
                        {[e.utmSource && `utm_source=${e.utmSource}`, e.utmMedium && `utm_medium=${e.utmMedium}`, e.utmCampaign && `utm_campaign=${e.utmCampaign}`, e.ref && `ref=${e.ref}`].filter(Boolean).join(", ")}
                      </Field>
                    )}
                    <Field label="Visitor">{e.visitor}</Field>
                    <Field label="Country">{e.country ?? "Unknown"}</Field>
                    <Field label="Device">
                      {`${e.deviceType}${e.screenWidth ? `, ${e.screenWidth}px wide` : ""}`}
                    </Field>
                    <Field label="Browser">{[e.browser, e.browserVersion].filter(Boolean).join(" ") || "Unknown"}</Field>
                    <Field label="OS">{[e.os, e.osVersion].filter(Boolean).join(" ") || "Unknown"}</Field>
                    <Field label="In reports">{e.debug ? "No: debug events never count" : "Yes"}</Field>
                    {e.props && (
                      <div className={styles.propsField}>
                        <dt>Properties</dt>
                        <dd>
                          <pre>{JSON.stringify(e.props, null, 2)}</pre>
                        </dd>
                      </div>
                    )}
                  </dl>
                </details>
              </li>
            ))}
          </ol>
        ) : (
          <p className={styles.empty}>
            {debugOnly
              ? "No debug events in the last 24 hours. Add data-debug to the script tag (or debug: true with npm) and load your site."
              : "No events in the last 24 hours."}
          </p>
        )}
      </section>

      <section className={styles.panel} aria-labelledby="rejected-title">
        <div className={styles.head}>
          <div>
            <h2 id="rejected-title" className={styles.title}>Turned away</h2>
            <p className={styles.hint}>Events the ingestion endpoint refused in the last 7 days, and why. Unknown keys aren&apos;t listed: they don&apos;t belong to any website.</p>
          </div>
        </div>
        {rejections.length ? (
          <table className={styles.rejections}>
            <thead>
              <tr>
                <th scope="col">Reason</th>
                <th scope="col">Environment</th>
                <th scope="col">Events</th>
                <th scope="col">Last seen</th>
              </tr>
            </thead>
            <tbody>
              {rejections.map((r) => (
                <tr key={`${r.reason}|${r.environment}|${r.detail}`}>
                  <th scope="row">
                    <strong>
                      {REASONS[r.reason] ?? r.reason}
                      {r.detail && <code>{r.detail}</code>}
                    </strong>
                    <span>{r.message}</span>
                  </th>
                  <td>{r.environment === "production" ? "Production" : "Development"}</td>
                  <td className={styles.count}>{r.count.toLocaleString()}</td>
                  <td className={styles.when}>{ago(r.lastAt, now)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className={styles.empty}>Nothing turned away in the last 7 days.</p>
        )}
      </section>
    </>
  );
}

function Field({ label, children }) {
  return (
    <div className={styles.field}>
      <dt>{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}
