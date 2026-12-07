import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Code, Info } from "lucide-react";
import { requireSession } from "@/lib/session";
import { getWebsiteForUser } from "@/lib/websites";
import { PRESETS, resolveRange, describeRange } from "@/lib/range";
import { getEventStatus, getOverview, getSeries, getBreakdowns, getLive } from "@/lib/reports";
import { getFreshness, manualRebuildAllowed, REBUILD_EVERY_MINUTES } from "@/lib/freshness";
import WebsiteHeader from "./WebsiteHeader";
import ReportsFrame from "./_reports/ReportsFrame";
import Overview from "./_reports/Overview";
import Breakdown from "./_reports/Breakdown";
import LivePanel from "./_reports/LivePanel";
import WaitingForFirstVisit from "./_reports/WaitingForFirstVisit";
import Freshness from "./_reports/Freshness";
import styles from "../websites.module.scss";
import reports from "./_reports/reports.module.scss";

export const metadata = { title: "Reports" };

const RECENT = 60 * 60 * 1000;

export default function ReportsPage({ params, searchParams }) {
  return (
    <main className={styles.page}>
      <Suspense fallback={<PageSkeleton />}>
        <ReportsContent params={params} searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function ReportsContent({ params, searchParams }) {
  const [{ id }, query, { user }] = await Promise.all([params, searchParams, requireSession()]);
  const website = await getWebsiteForUser(user.id, id);
  if (!website) notFound();
  const status = await getEventStatus(website.id);
  const header = <WebsiteHeader website={website} current="reports" />;

  // Setup status: nothing has arrived yet.
  if (!status.production && !status.development) {
    return (
      <>
        {header}
        <section className={reports.setup} aria-labelledby="setup-heading">
          <h2 id="setup-heading" className={reports.setupTitle}>Waiting for your first visit</h2>
          <p className={styles.hint}>
            Add the tracking snippet to {website.domain}, then open the site in a browser. Reports appear here as soon as the first visit arrives.
          </p>
          <WaitingForFirstVisit websiteId={website.id}>Listening for visits. This page updates by itself.</WaitingForFirstVisit>
          <Link href={`/dashboard/websites/${website.id}/install`} className={reports.setupAction}>
            <Code aria-hidden="true" />
            Get the snippet
          </Link>
        </section>
      </>
    );
  }

  // Production by default; development when that's the only one with data.
  const env = query.env === "development" || query.env === "production" ? query.env : status.production ? "production" : "development";
  const tz = website.timezone;
  const range = resolveRange(query, tz);
  const [overview, series, lists, live, freshness] = await Promise.all([
    getOverview(website.id, env, range),
    getSeries(website.id, env, range, tz),
    getBreakdowns(website.id, env, range),
    getLive(website.id, env),
    getFreshness(website.id),
  ]);

  const points = series.map((p) => ({ ...p, ...bucketLabels(p.key, range.unit, range.days) }));
  // The last bucket is still filling up when the range runs to now.
  if (points.length && range.to.getTime() > range.now) {
    const last = points.at(-1);
    points[points.length - 1] = { ...last, partial: true, full: `${last.full} (so far)` };
  }
  const hasNumbers = overview.current.pageviews > 0 || overview.current.sessions > 0 || lists.events.length > 0;
  const lastEvent = status[env] ? new Date(status[env]).getTime() : 0;
  const description = describeRange(range);

  return (
    <>
      {header}
      <ReportsFrame
        basePath={`/dashboard/websites/${website.id}`}
        presets={PRESETS}
        preset={range.preset}
        first={range.first}
        last={range.last}
        today={range.today}
        env={env}
        status={<Freshness websiteId={website.id} rebuiltAt={freshness.rebuiltAt} waiting={freshness.waiting} serverNow={range.now} every={REBUILD_EVERY_MINUTES} manual={manualRebuildAllowed()} />}
      >
        {!hasNumbers && (
          <p className={styles.notice} role="status">
            <Info aria-hidden="true" />
            {lastEvent > range.now - RECENT
              ? manualRebuildAllowed()
                ? "Visits are arriving. Running locally, reports update when you press Rebuild now; Right now shows them already."
                : "Visits are arriving. Reports update every 10 minutes; Right now shows them already."
              : `No visits ${description === "today" || description === "yesterday" ? description : `in ${description}`} in ${env}.`}
          </p>
        )}

        <Overview
          current={overview.current}
          previous={overview.previous}
          points={points}
          compareLabel={`compared with the ${range.preset === "today" ? "same hours yesterday" : `${range.days === 1 ? "day" : `${range.days} days`} before`}`}
          unitLabel={range.unit}
        />

        <div className={reports.grid}>
          <Breakdown
            title="Pages"
            tabs={[
              { id: "top", label: "Top", column: "Page", value: "Views", rows: lists.pages, empty: "No page views in this period." },
              { id: "entry", label: "Entry", column: "First page of a visit", value: "Visits", rows: lists.entries, empty: "No visits in this period." },
              { id: "exit", label: "Exit", column: "Last page of a visit", value: "Visits", rows: lists.exits, empty: "No visits in this period." },
            ]}
          />
          <Breakdown
            title="Sources"
            tabs={[
              { id: "source", label: "Sources", column: "Source", value: "Visitors", rows: lists.sources, empty: "No visits in this period." },
              { id: "medium", label: "Mediums", column: "utm_medium", value: "Visitors", rows: lists.mediums, empty: "No visits with utm_medium in this period." },
              { id: "campaign", label: "Campaigns", column: "utm_campaign", value: "Visitors", rows: lists.campaigns, empty: "No visits with utm_campaign in this period." },
            ]}
          />
          <Breakdown
            title="Locations"
            tabs={[{ id: "country", label: "Countries", column: "Country", value: "Visitors", rows: lists.countries.map(countryRow), empty: "No visits in this period." }]}
          />
          <Breakdown
            title="Devices"
            tabs={[
              { id: "device", label: "Devices", column: "Device", value: "Visitors", rows: lists.devices.map(named), empty: "No visits in this period." },
              { id: "browser", label: "Browsers", column: "Browser", value: "Visitors", rows: lists.browsers.map(named), empty: "No visits in this period." },
              { id: "os", label: "OS", column: "Operating system", value: "Visitors", rows: lists.oses.map(named), empty: "No visits in this period." },
            ]}
          />
          <Breakdown
            title="Custom events"
            tabs={[
              {
                id: "events",
                label: "Events",
                column: "Event",
                value: "Count",
                rows: lists.events,
                empty: "No custom events in this period. Send them with whosLooking.track(\"name\").",
              },
            ]}
          />
          <LivePanel key={env} websiteId={website.id} env={env} initial={live} />
        </div>
      </ReportsFrame>
    </>
  );
}

const regionNames = new Intl.DisplayNames(["en"], { type: "region" });

function countryRow(row) {
  let label = "Unknown";
  if (row.label) {
    try {
      label = regionNames.of(row.label) ?? row.label;
    } catch {
      label = row.label;
    }
  }
  return { ...row, label };
}

/** "" → Unknown; "desktop" → Desktop. */
function named(row) {
  if (!row.label || row.label === "unknown") return { ...row, label: "Unknown" };
  return { ...row, label: row.label[0].toUpperCase() + row.label.slice(1) };
}

/** Axis and tooltip labels for a bucket key ("2026-12-05" or "2026-12-05 14"). */
function bucketLabels(key, unit, days) {
  const [day, hour] = key.split(" ");
  const date = new Date(`${day}T${hour ?? "00"}:00:00Z`);
  const fmt = (options) => new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", ...options }).format(date);
  if (unit === "hour") {
    const time = `${hour}:00`;
    return { label: days > 1 ? `${fmt({ weekday: "short" })} ${time}` : time, full: `${fmt({ weekday: "short", day: "numeric", month: "short" })}, ${time}` };
  }
  return { label: fmt({ day: "numeric", month: "short" }), full: fmt({ weekday: "short", day: "numeric", month: "short", year: "numeric" }) };
}

function PageSkeleton() {
  return (
    <div className={styles.skeletonWrap} aria-busy="true" aria-label="Loading reports">
      <div className={styles.skeletonLine} />
      <div className={styles.skeletonHead} />
      <div className={styles.skeletonBlock} />
    </div>
  );
}
