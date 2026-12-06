// Sessions and hourly rollups, derived from raw events (docs/how-we-count.md).
//
// Plain SQL with no Prisma import, so the ingestion Worker (cron), the CLI
// (scripts/rollup.js) and the tests all share it. Each run rebuilds a range
// of UTC hours from scratch inside one transaction: same events in, same rows
// out, and reports never see a half-written range.
//
//   visit_session  one row per visit; a visit belongs to the hour it started in
//   stats_hourly   counts that add up across hours, per dimension value
//
// Session rules:
//   - A new session starts when a visitor's previous event is more than
//     30 minutes earlier. That only needs a 30-minute look-back, so any range
//     can be rebuilt on its own.
//   - Cookieless visitor IDs change at midnight UTC (new daily salt), so those
//     sessions end at midnight with no extra rule. Identified IDs don't change,
//     so identified sessions carry on past midnight.
//   - Debug events are left out. Environments are never mixed.

export const SESSION_GAP_MINUTES = 30;
/** The cron rebuilds the last 26 hours: every session that could still change. */
export const ROLLING_HOURS = 26;
/** Events up to this long after a range's end still count toward sessions that started in it. */
export const MAX_SESSION_HOURS = 24;

const HOUR = 60 * 60 * 1000;
const LOCK_KEY = 4_124_001; // pg_advisory_xact_lock: one rebuild at a time
const MAX_VALUE_LENGTH = 600; // dimension values are part of the primary key

/**
 * @typedef {{ text: string, params: unknown[] }} Statement
 * @typedef {(statements: Statement[]) => Promise<unknown>} RunInTransaction
 *   runs the statements in order, in one transaction
 */

/** @param {Date | number | string} date */
export function floorHour(date) {
  const ms = new Date(date).getTime();
  return new Date(ms - (((ms % HOUR) + HOUR) % HOUR));
}

/**
 * The range the cron rebuilds: from 26 hours before the current hour until the
 * end of the current hour. Older hours are closed and never touched again.
 */
export function rollingRange(now = Date.now()) {
  const current = floorHour(now).getTime();
  return { from: new Date(current - ROLLING_HOURS * HOUR), to: new Date(current + HOUR) };
}

/**
 * The statements that rebuild sessions starting in [from, to) and the hourly
 * stats for those hours. `from` and `to` must be on the hour.
 * @param {{ from: Date, to: Date }} range
 * @returns {Statement[]}
 */
export function rollupStatements({ from, to }) {
  const start = new Date(from);
  const end = new Date(to);
  if (!(start < end)) throw new Error("rollup: `from` must be before `to`.");
  if (start.getTime() % HOUR || end.getTime() % HOUR) throw new Error("rollup: `from` and `to` must be on the hour (UTC).");
  const range = [start.toISOString(), end.toISOString()];
  const eventsUntil = new Date(end.getTime() + MAX_SESSION_HOURS * HOUR).toISOString();

  return [
    { text: `SELECT pg_advisory_xact_lock(${LOCK_KEY})`, params: [] },
    { text: `DELETE FROM visit_session WHERE "startedAt" >= $1::timestamptz AND "startedAt" < $2::timestamptz`, params: range },
    { text: INSERT_SESSIONS, params: [...range, eventsUntil] },
    { text: `DELETE FROM stats_hourly WHERE hour >= $1::timestamptz AND hour < $2::timestamptz`, params: range },
    { text: INSERT_STATS, params: range },
    // Only a range that reaches the present makes the reports fresh.
    { text: MARK_REBUILT, params: [range[1]] },
  ];
}

/**
 * Rebuild [from, to) one UTC day per transaction, so a long backfill never
 * holds one huge transaction. Returns the number of chunks run.
 * @param {RunInTransaction} runInTransaction
 * @param {{ from: Date, to: Date }} range
 */
export async function rebuildRange(runInTransaction, { from, to }) {
  const end = new Date(to).getTime();
  let chunk = new Date(from).getTime();
  let chunks = 0;
  while (chunk < end) {
    const next = Math.min(end, Math.floor(chunk / (24 * HOUR)) * 24 * HOUR + 24 * HOUR);
    await runInTransaction(rollupStatements({ from: new Date(chunk), to: new Date(next) }));
    chunk = next;
    chunks++;
  }
  return chunks;
}

// $1 to. Skipped for ranges entirely in the past (backfills).
const MARK_REBUILT = `
INSERT INTO rollup_state (id, "rebuiltAt")
SELECT 'stats', now() WHERE $1::timestamptz > now()
ON CONFLICT (id) DO UPDATE SET "rebuiltAt" = excluded."rebuiltAt"`;

// Events in a stable order: server time, then the client clock (orders a
// batch that arrived together), then insertion order.
const ORDER = `"receivedAt", "clientAt" NULLS LAST, id`;
const VISIT = `"websiteId", environment, "visitorId"`;
const HOUR_OF = (column) => `date_bin('1 hour', ${column}, timestamptz '2000-01-01 00:00:00+00')`;

// $1 from, $2 to: sessions that start in [from, to).
// $3: events after `to` still count toward those sessions until here.
const INSERT_SESSIONS = `
WITH ev AS (
  SELECT id, "websiteId", environment, "visitorId", "receivedAt", "clientAt", type, path,
         "referrerHost", "utmSource", "utmMedium", "utmCampaign", ref,
         country, browser, os, "deviceType",
         CASE WHEN "receivedAt" - lag("receivedAt") OVER w <= interval '${SESSION_GAP_MINUTES} minutes'
              THEN 0 ELSE 1 END AS starts
  FROM event
  WHERE NOT debug
    AND "receivedAt" >= $1::timestamptz - interval '${SESSION_GAP_MINUTES} minutes'
    AND "receivedAt" < $3::timestamptz
  WINDOW w AS (PARTITION BY ${VISIT} ORDER BY ${ORDER})
),
numbered AS (
  SELECT *, sum(starts) OVER (PARTITION BY ${VISIT} ORDER BY ${ORDER} ROWS UNBOUNDED PRECEDING) AS n
  FROM ev
),
visits AS (
  SELECT ${VISIT}, n,
         min("receivedAt") AS started,
         max("receivedAt") AS ended,
         count(*) FILTER (WHERE type = 'pageview') AS pageviews,
         count(*) FILTER (WHERE type = 'custom') AS custom_events,
         (array_agg(path ORDER BY ${ORDER}) FILTER (WHERE type = 'pageview'))[1] AS entry_path,
         (array_agg(path ORDER BY "receivedAt" DESC, "clientAt" DESC NULLS FIRST, id DESC)
            FILTER (WHERE type = 'pageview'))[1] AS exit_path
  FROM numbered
  GROUP BY ${VISIT}, n
  HAVING min("receivedAt") >= $1::timestamptz AND min("receivedAt") < $2::timestamptz
),
-- Where the visit came from: its first page view (its first event if it had none).
first_touch AS (
  SELECT DISTINCT ON (${VISIT}, n) ${VISIT}, n,
         "utmSource", ref, "referrerHost", "utmMedium", "utmCampaign",
         country, browser, os, "deviceType"
  FROM numbered
  ORDER BY ${VISIT}, n, (type <> 'pageview'), ${ORDER}
)
INSERT INTO visit_session (
  "websiteId", environment, "visitorId", "startedAt", "endedAt", "durationSeconds",
  pageviews, "customEvents", bounce, "entryPath", "exitPath",
  source, "referrerHost", "utmMedium", "utmCampaign", country, browser, os, "deviceType"
)
SELECT v."websiteId", v.environment, v."visitorId", v.started, v.ended,
       floor(extract(epoch FROM v.ended - v.started))::int,
       v.pageviews, v.custom_events, (v.pageviews = 1 AND v.custom_events = 0),
       v.entry_path, v.exit_path,
       coalesce(nullif(f."utmSource", ''), nullif(f.ref, ''), whoslooking_source_name(f."referrerHost"), 'Direct / None'),
       f."referrerHost", f."utmMedium", f."utmCampaign", f.country, f.browser, f.os, f."deviceType"
FROM visits v
JOIN first_touch f USING ("websiteId", environment, "visitorId", n)`;

// $1 from, $2 to. Event counts by the event's hour; session counts by the
// hour the session started. "" stands for none/unknown.
const INSERT_STATS = `
WITH e AS (
  SELECT "websiteId", environment, ${HOUR_OF(`"receivedAt"`)} AS hour, type,
         left(path, ${MAX_VALUE_LENGTH}) AS path, name
  FROM event
  WHERE NOT debug AND "receivedAt" >= $1::timestamptz AND "receivedAt" < $2::timestamptz
),
s AS (
  SELECT *, ${HOUR_OF(`"startedAt"`)} AS hour
  FROM visit_session
  WHERE "startedAt" >= $1::timestamptz AND "startedAt" < $2::timestamptz
),
parts ("websiteId", environment, hour, dimension, value, pageviews, custom_events, sessions, bounces, duration, entries, exits) AS (
  SELECT "websiteId", environment, hour, 'total'::"StatsDimension", '',
         count(*) FILTER (WHERE type = 'pageview'), count(*) FILTER (WHERE type = 'custom'), 0, 0, 0, 0, 0
  FROM e GROUP BY 1, 2, 3
  UNION ALL
  SELECT "websiteId", environment, hour, 'page', path, count(*), 0, 0, 0, 0, 0, 0
  FROM e WHERE type = 'pageview' GROUP BY 1, 2, 3, 5
  UNION ALL
  SELECT "websiteId", environment, hour, 'event', name, 0, count(*), 0, 0, 0, 0, 0
  FROM e WHERE type = 'custom' GROUP BY 1, 2, 3, 5
  UNION ALL
  SELECT "websiteId", environment, hour, 'total', '', 0, 0,
         count(*), count(*) FILTER (WHERE bounce), sum("durationSeconds"), 0, 0
  FROM s GROUP BY 1, 2, 3
  UNION ALL
  SELECT "websiteId", environment, hour, 'page', left("entryPath", ${MAX_VALUE_LENGTH}), 0, 0, 0, 0, 0, count(*), 0
  FROM s WHERE "entryPath" IS NOT NULL GROUP BY 1, 2, 3, 5
  UNION ALL
  SELECT "websiteId", environment, hour, 'page', left("exitPath", ${MAX_VALUE_LENGTH}), 0, 0, 0, 0, 0, 0, count(*)
  FROM s WHERE "exitPath" IS NOT NULL GROUP BY 1, 2, 3, 5
  UNION ALL
  SELECT s."websiteId", s.environment, s.hour, d.dimension, d.value,
         sum(s.pageviews), sum(s."customEvents"),
         count(*), count(*) FILTER (WHERE s.bounce), sum(s."durationSeconds"), 0, 0
  FROM s
  CROSS JOIN LATERAL (VALUES
    ('source'::"StatsDimension", left(s.source, ${MAX_VALUE_LENGTH})),
    ('utm_medium', left(coalesce(s."utmMedium", ''), ${MAX_VALUE_LENGTH})),
    ('utm_campaign', left(coalesce(s."utmCampaign", ''), ${MAX_VALUE_LENGTH})),
    ('country', coalesce(s.country, '')),
    ('device', s."deviceType"::text),
    ('browser', coalesce(s.browser, '')),
    ('os', coalesce(s.os, ''))
  ) AS d (dimension, value)
  GROUP BY 1, 2, 3, 4, 5
)
INSERT INTO stats_hourly (
  "websiteId", environment, hour, dimension, value,
  pageviews, "customEvents", sessions, bounces, "durationSeconds", entries, exits
)
SELECT "websiteId", environment, hour, dimension, value,
       sum(pageviews), sum(custom_events), sum(sessions), sum(bounces), sum(duration), sum(entries), sum(exits)
FROM parts
GROUP BY 1, 2, 3, 4, 5`;
