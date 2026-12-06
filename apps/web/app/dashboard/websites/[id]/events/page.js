import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireSession } from "@/lib/session";
import { getWebsiteForUser } from "@/lib/websites";
import { PRESETS, resolveRange, describeRange } from "@/lib/range";
import { getEventStatus } from "@/lib/reports";
import { getCustomEvents, getEventProperties } from "@/lib/debug";
import { formatCount } from "@/lib/format";
import WebsiteHeader from "../WebsiteHeader";
import ReportsFrame from "../_reports/ReportsFrame";
import Breakdown from "../_reports/Breakdown";
import styles from "../../websites.module.scss";
import reports from "../_reports/reports.module.scss";
import events from "./events.module.scss";

export const metadata = { title: "Events" };

export default function EventsPage({ params, searchParams }) {
  return (
    <main className={styles.page}>
      <Suspense fallback={<div className={styles.skeletonBlock} aria-busy="true" aria-label="Loading events" />}>
        <EventsContent params={params} searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function EventsContent({ params, searchParams }) {
  const [{ id }, query, { user }] = await Promise.all([params, searchParams, requireSession()]);
  const website = await getWebsiteForUser(user.id, id);
  if (!website) notFound();
  const status = await getEventStatus(website.id);
  const env = query.env === "development" || query.env === "production" ? query.env : status.production || !status.development ? "production" : "development";
  const range = resolveRange(query, website.timezone);
  const list = await getCustomEvents(website.id, env, range);
  const selected = list.find((e) => e.label === query.event) ?? list[0];
  const properties = selected ? await getEventProperties(website.id, env, range, selected.label, selected.value) : [];

  const base = `/dashboard/websites/${website.id}/events`;
  const rangeParams = range.preset === "custom" ? { from: range.first, to: range.last } : { range: range.preset };
  const hrefFor = (name) => `${base}?${new URLSearchParams({ ...rangeParams, env, event: name })}`;
  const description = describeRange(range);

  return (
    <>
      <WebsiteHeader website={website} current="events" />
      <ReportsFrame
        basePath={base}
        presets={PRESETS}
        preset={range.preset}
        first={range.first}
        last={range.last}
        today={range.today}
        env={env}
        extra={selected ? { event: selected.label } : {}}
      >
        {list.length === 0 ? (
          <section className={reports.setup} aria-labelledby="no-events">
            <h2 id="no-events" className={reports.setupTitle}>No custom events {description === "today" || description === "yesterday" ? description : `in ${description}`}</h2>
            <p className={styles.hint}>
              Custom events record what visitors do: sign-ups, downloads, button clicks. Send one from your site, with optional properties to break it down by:
            </p>
            <pre className={events.code}>
              <code>{`window.whosLooking.track("signup", { plan: "pro" });`}</code>
            </pre>
            <p className={styles.hint}>With the npm package: <code className={events.inline}>track(&quot;signup&quot;, {"{"} plan: &quot;pro&quot; {"}"})</code>.</p>
          </section>
        ) : (
          <div className={events.layout}>
            <section className={reports.panel} aria-labelledby="event-list">
              <div className={reports.panelHead}>
                <h2 id="event-list" className={reports.panelTitle}>Custom events</h2>
              </div>
              <ul className={events.list}>
                <li className={events.listHead} aria-hidden="true">
                  <span>Event</span>
                  <span>Count</span>
                  <span>Visitors</span>
                </li>
                {list.map((e) => (
                  <li key={e.label}>
                    <Link href={hrefFor(e.label)} className={events.item} aria-current={e.label === selected.label ? "true" : undefined} scroll={false}>
                      <code>{e.label}</code>
                      <span>{formatCount(e.value)}</span>
                      <span>{formatCount(e.visitors)}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>

            <div className={events.detail}>
              <header className={events.detailHead}>
                <h2 className={events.detailTitle}>
                  <code>{selected.label}</code>
                </h2>
                <p className={styles.hint}>
                  {formatCount(selected.value)} {selected.value === 1 ? "time" : "times"}, by {formatCount(selected.visitors)} {selected.visitors === 1 ? "visitor" : "visitors"}.
                  Properties come from raw events, kept for {website.retentionDays} days.
                </p>
              </header>
              {properties.length ? (
                <div className={events.properties}>
                  {properties.map((p) => (
                    <Breakdown
                      key={p.key}
                      title={p.key}
                      tabs={[
                        {
                          id: "values",
                          label: "Values",
                          column: p.others ? `Value (top 10 of ${p.others + 10})` : "Value",
                          value: "Events",
                          rows: p.rows,
                          empty: "No values.",
                        },
                      ]}
                    />
                  ))}
                </div>
              ) : (
                <p className={events.noProps}>
                  This event has no properties. Add them as the second argument to break it down, for example{" "}
                  <code className={events.inline}>{`track("${selected.label}", { plan: "pro" })`}</code>.
                </p>
              )}
            </div>
          </div>
        )}
      </ReportsFrame>
    </>
  );
}
