import "server-only";
import { prisma } from "@whoslooking/db";

// Debug page and event explorer queries: raw events (within retention) and the
// Worker's rejection counts. Dates go in as UTC strings, cast in SQL (see lib/reports.js).

const q = (text, ...params) => prisma.$queryRawUnsafe(text, ...params.map((p) => (p instanceof Date ? p.toISOString() : p)));

/**
 * The newest events from the last 24 hours, newer than `after` (an event id).
 * @param {string} websiteId
 * @param {{ env?: "production" | "development" | null, debugOnly?: boolean, after?: string }} options
 */
export async function getRecentEvents(websiteId, { env = null, debugOnly = true, after = "0" } = {}) {
  const rows = await q(
    `SELECT id::text AS id, "receivedAt", environment::text AS environment, type::text AS type, name,
            hostname, path, query, title, "referrerHost", "utmSource", "utmMedium", "utmCampaign", ref,
            left("visitorId", 8) AS visitor, country, browser, "browserVersion", os, "osVersion",
            "deviceType"::text AS "deviceType", "screenWidth", props, debug
     FROM event
     WHERE "websiteId" = $1
       AND ($2::text IS NULL OR environment::text = $2)
       AND (NOT $3::boolean OR debug)
       AND id > $4::bigint
       AND "receivedAt" > now() - interval '24 hours'
     ORDER BY id DESC
     LIMIT 50`,
    websiteId, env, debugOnly, /^\d+$/.test(after) ? after : "0"
  );
  return rows.map((r) => ({ ...r, receivedAt: new Date(r.receivedAt).toISOString() }));
}

/** What the Worker turned away in the last 7 days, newest first. */
export async function getRejections(websiteId) {
  const rows = await q(
    `SELECT reason::text AS reason, detail, environment::text AS environment, sum(count)::int AS count,
            max("lastAt") AS "lastAt", (array_agg(message ORDER BY "lastAt" DESC))[1] AS message
     FROM ingest_rejection
     WHERE "websiteId" = $1 AND hour >= now() - interval '7 days'
     GROUP BY 1, 2, 3
     ORDER BY max("lastAt") DESC
     LIMIT 50`,
    websiteId
  );
  return rows.map((r) => ({ ...r, lastAt: new Date(r.lastAt).toISOString() }));
}

/** Custom events in a range: count and unique visitors, from raw events. */
export function getCustomEvents(websiteId, env, range) {
  return q(
    `SELECT name AS label, count(*)::float8 AS value, count(DISTINCT "visitorId")::float8 AS visitors
     FROM event
     WHERE "websiteId" = $1 AND environment = $2::"EnvironmentKind" AND type = 'custom' AND NOT debug
       AND "receivedAt" >= $3::timestamptz AND "receivedAt" < $4::timestamptz
     GROUP BY 1 ORDER BY 2 DESC, 1 LIMIT 50`,
    websiteId, env, range.from, range.to
  );
}

/** How many times one custom event was sent in the range (debug excluded). */
export async function countEvent(websiteId, env, range, name) {
  const [row] = await q(
    `SELECT count(*)::float8 AS n FROM event
     WHERE "websiteId" = $1 AND environment = $2::"EnvironmentKind" AND type = 'custom' AND NOT debug
       AND name = $5 AND "receivedAt" >= $3::timestamptz AND "receivedAt" < $4::timestamptz`,
    websiteId, env, range.from, range.to, name
  );
  return row.n;
}

/**
 * One custom event's properties: for each key, how often it was set and its
 * top values. Events without the key are counted as "(not set)".
 * @returns {Promise<{ key: string, set: number, rows: { label: string, value: number }[], others: number }[]>}
 */
export async function getEventProperties(websiteId, env, range, name, total) {
  const rows = await q(
    `SELECT p.key, p.value, count(*)::float8 AS n
     FROM event e
     CROSS JOIN LATERAL jsonb_each_text(CASE WHEN jsonb_typeof(e.props) = 'object' THEN e.props ELSE '{}'::jsonb END) AS p
     WHERE e."websiteId" = $1 AND e.environment = $2::"EnvironmentKind" AND e.type = 'custom' AND NOT e.debug
       AND e.name = $5 AND e."receivedAt" >= $3::timestamptz AND e."receivedAt" < $4::timestamptz
     GROUP BY 1, 2`,
    websiteId, env, range.from, range.to, name
  );
  const byKey = new Map();
  for (const r of rows) {
    if (!byKey.has(r.key)) byKey.set(r.key, []);
    byKey.get(r.key).push({ label: r.value, value: r.n });
  }
  return [...byKey.entries()]
    .map(([key, values]) => {
      values.sort((a, b) => b.value - a.value || a.label.localeCompare(b.label));
      const set = values.reduce((a, v) => a + v.value, 0);
      const top = values.slice(0, 10);
      if (total > set) top.push({ label: "(not set)", value: total - set });
      return { key, set, rows: top, others: Math.max(0, values.length - 10) };
    })
    .sort((a, b) => b.set - a.set || a.key.localeCompare(b.key));
}
