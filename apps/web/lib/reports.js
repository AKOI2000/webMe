import "server-only";
import { prisma } from "@whoslooking/db";

// Report queries. Totals, pages and custom events come from stats_hourly;
// unique visitors and the session breakdowns (source, country, device…) from
// visit_session, because distinct visitors don't add up across hours.
// Every query is scoped to one website and one environment, and takes a
// { from, to } pair of UTC hour instants (see lib/range.js).

// Dates go in as exact UTC strings and are cast in SQL: the driver would
// otherwise send a Date as local wall-clock time without its offset.
const q = (text, ...params) => prisma.$queryRawUnsafe(text, ...params.map((p) => (p instanceof Date ? p.toISOString() : p)));
const ENV = `$2::"EnvironmentKind"`;
const TOP = 10;
/** A LIMIT is interpolated, so it must be a small positive integer. */
const int = (n) => {
  if (!Number.isInteger(n) || n < 1 || n > 1000) throw new Error(`reports: bad limit ${n}`);
  return n;
};

/** When each environment last received an event (debug included): drives the setup state. */
export async function getEventStatus(websiteId) {
  const rows = await q(
    `SELECT environment::text AS environment, max("receivedAt") AS last FROM event WHERE "websiteId" = $1 GROUP BY 1`,
    websiteId
  );
  return Object.fromEntries(rows.map((r) => [r.environment, r.last]));
}

async function totals(websiteId, env, { from, to }) {
  const [[t], [v]] = await Promise.all([
    q(
      `SELECT coalesce(sum(pageviews), 0)::float8 AS pageviews, coalesce(sum(sessions), 0)::float8 AS sessions,
              coalesce(sum(bounces), 0)::float8 AS bounces, coalesce(sum("durationSeconds"), 0)::float8 AS duration
       FROM stats_hourly
       WHERE "websiteId" = $1 AND environment = ${ENV} AND dimension = 'total' AND hour >= $3::timestamptz AND hour < $4::timestamptz`,
      websiteId, env, from, to
    ),
    q(
      `SELECT count(DISTINCT "visitorId")::float8 AS visitors FROM visit_session
       WHERE "websiteId" = $1 AND environment = ${ENV} AND "startedAt" >= $3::timestamptz AND "startedAt" < $4::timestamptz`,
      websiteId, env, from, to
    ),
  ]);
  return metrics({ ...t, visitors: v.visitors });
}

/** The five headline metrics from raw sums. Rates are null when there were no sessions. */
function metrics({ visitors = 0, sessions = 0, pageviews = 0, bounces = 0, duration = 0 }) {
  return {
    visitors,
    sessions,
    pageviews,
    bounceRate: sessions ? bounces / sessions : null,
    avgDuration: sessions ? duration / sessions : null,
  };
}

/** Headline metrics for the range and the period before it. */
export async function getOverview(websiteId, env, range) {
  const [current, previous] = await Promise.all([totals(websiteId, env, range), totals(websiteId, env, range.previous)]);
  return { current, previous };
}

/** One point per bucket (hour or day in the website's timezone), zeros filled in. */
export async function getSeries(websiteId, env, range, timeZone) {
  const fmt = range.unit === "hour" ? "YYYY-MM-DD HH24" : "YYYY-MM-DD";
  const [stats, visitors] = await Promise.all([
    q(
      `SELECT to_char(hour AT TIME ZONE $5, $6) AS key, sum(pageviews)::float8 AS pageviews, sum(sessions)::float8 AS sessions,
              sum(bounces)::float8 AS bounces, sum("durationSeconds")::float8 AS duration
       FROM stats_hourly
       WHERE "websiteId" = $1 AND environment = ${ENV} AND dimension = 'total' AND hour >= $3::timestamptz AND hour < $4::timestamptz
       GROUP BY 1`,
      websiteId, env, range.from, range.to, timeZone, fmt
    ),
    q(
      `SELECT to_char("startedAt" AT TIME ZONE $5, $6) AS key, count(DISTINCT "visitorId")::float8 AS visitors
       FROM visit_session
       WHERE "websiteId" = $1 AND environment = ${ENV} AND "startedAt" >= $3::timestamptz AND "startedAt" < $4::timestamptz
       GROUP BY 1`,
      websiteId, env, range.from, range.to, timeZone, fmt
    ),
  ]);
  const byKey = new Map(stats.map((r) => [r.key, r]));
  const visitorsByKey = new Map(visitors.map((r) => [r.key, r.visitors]));
  return range.buckets().map((key) => ({ key, ...metrics({ ...byKey.get(key), visitors: visitorsByKey.get(key) ?? 0 }) }));
}

/** Top values of a stats_hourly dimension, by one of its columns. */
function topStats(websiteId, env, range, dimension, column, limit = TOP) {
  return q(
    `SELECT value AS label, sum("${column}")::float8 AS value
     FROM stats_hourly
     WHERE "websiteId" = $1 AND environment = ${ENV} AND dimension = $5::"StatsDimension" AND hour >= $3::timestamptz AND hour < $4::timestamptz
     GROUP BY 1 HAVING sum("${column}") > 0
     ORDER BY 2 DESC, 1 LIMIT ${int(limit)}`,
    websiteId, env, range.from, range.to, dimension
  );
}

// visit_session columns that reports break down by (a fixed list: column
// names can't be query parameters).
const SESSION_COLUMNS = {
  source: `source`,
  medium: `"utmMedium"`,
  campaign: `"utmCampaign"`,
  country: `country`,
  device: `"deviceType"::text`,
  browser: `browser`,
  os: `os`,
};

/** Top values of a session attribute, by unique visitors. */
function topVisitors(websiteId, env, range, key, { skipEmpty = false, limit = TOP } = {}) {
  const column = SESSION_COLUMNS[key];
  return q(
    `SELECT coalesce(${column}, '') AS label, count(DISTINCT "visitorId")::float8 AS value
     FROM visit_session
     WHERE "websiteId" = $1 AND environment = ${ENV} AND "startedAt" >= $3::timestamptz AND "startedAt" < $4::timestamptz
       ${skipEmpty ? `AND coalesce(${column}, '') <> ''` : ""}
     GROUP BY 1 ORDER BY 2 DESC, 1 LIMIT ${int(limit)}`,
    websiteId, env, range.from, range.to
  );
}

/** Every breakdown panel's lists, fetched together. */
export async function getBreakdowns(websiteId, env, range) {
  const [pages, entries, exits, sources, mediums, campaigns, countries, devices, browsers, oses, events] = await Promise.all([
    topStats(websiteId, env, range, "page", "pageviews"),
    topStats(websiteId, env, range, "page", "entries"),
    topStats(websiteId, env, range, "page", "exits"),
    topVisitors(websiteId, env, range, "source"),
    topVisitors(websiteId, env, range, "medium", { skipEmpty: true }),
    topVisitors(websiteId, env, range, "campaign", { skipEmpty: true }),
    topVisitors(websiteId, env, range, "country"),
    topVisitors(websiteId, env, range, "device"),
    topVisitors(websiteId, env, range, "browser"),
    topVisitors(websiteId, env, range, "os"),
    topStats(websiteId, env, range, "event", "customEvents"),
  ]);
  return { pages, entries, exits, sources, mediums, campaigns, countries, devices, browsers, oses, events };
}

/**
 * One breakdown, by name, for the stats API. Each has the metric it's ranked by:
 * page views for pages, visits for entry and exit pages, event count for
 * custom events, unique visitors for everything about the visit.
 */
export const BREAKDOWNS = {
  pages: { metric: "pageviews", get: (w, e, r, limit) => topStats(w, e, r, "page", "pageviews", limit) },
  "entry-pages": { metric: "visits", get: (w, e, r, limit) => topStats(w, e, r, "page", "entries", limit) },
  "exit-pages": { metric: "visits", get: (w, e, r, limit) => topStats(w, e, r, "page", "exits", limit) },
  sources: { metric: "visitors", get: (w, e, r, limit) => topVisitors(w, e, r, "source", { limit }) },
  "utm-mediums": { metric: "visitors", get: (w, e, r, limit) => topVisitors(w, e, r, "medium", { skipEmpty: true, limit }) },
  "utm-campaigns": { metric: "visitors", get: (w, e, r, limit) => topVisitors(w, e, r, "campaign", { skipEmpty: true, limit }) },
  countries: { metric: "visitors", get: (w, e, r, limit) => topVisitors(w, e, r, "country", { limit }) },
  devices: { metric: "visitors", get: (w, e, r, limit) => topVisitors(w, e, r, "device", { limit }) },
  browsers: { metric: "visitors", get: (w, e, r, limit) => topVisitors(w, e, r, "browser", { limit }) },
  "operating-systems": { metric: "visitors", get: (w, e, r, limit) => topVisitors(w, e, r, "os", { limit }) },
  events: { metric: "count", get: (w, e, r, limit) => topStats(w, e, r, "event", "customEvents", limit) },
};

/**
 * Real-time, from raw events (debug excluded): visitors in the last 5 minutes
 * and the pages they've viewed in the last 30.
 */
export async function getLive(websiteId, env, { pages: pageLimit = 5 } = {}) {
  const [[now], pages, status] = await Promise.all([
    q(
      `SELECT count(DISTINCT "visitorId")::int AS visitors FROM event
       WHERE "websiteId" = $1 AND environment = ${ENV} AND NOT debug AND "receivedAt" >= now() - interval '5 minutes'`,
      websiteId, env
    ),
    q(
      `SELECT path AS label, count(*)::int AS value FROM event
       WHERE "websiteId" = $1 AND environment = ${ENV} AND NOT debug AND type = 'pageview'
         AND "receivedAt" >= now() - interval '30 minutes'
       GROUP BY 1 ORDER BY 2 DESC, 1 LIMIT ${int(pageLimit)}`,
      websiteId, env
    ),
    getEventStatus(websiteId),
  ]);
  return { visitors: now.visitors, pages, hasEvents: Object.keys(status).length > 0 };
}
