// Events turned away, counted per website, UTC hour, reason and detail, for the
// website's Debug page. Recorded after the response (waitUntil), and a failure
// here never affects the response. Only rejections we can tie to a website are
// kept: an unknown key belongs to nobody. Nothing about the visitor is stored.

const HOUR = 60 * 60 * 1000;
const DETAIL_MAX = 200;
const KEEP_DAYS = 30;

/**
 * @typedef {{ websiteId: string, environment: string, reason: "invalid_event"|"domain_not_allowed"|"revoked_key"|"bot", detail?: string, message: string }} Rejection
 */

/**
 * Add rejections to the hourly counts in one statement.
 * @param {(text: string, params: unknown[]) => Promise<any[]>} query
 * @param {Rejection[]} rejections
 * @returns {Promise<number>} rows written
 */
export async function recordRejections(query, rejections, now = Date.now()) {
  if (!rejections.length) return 0;

  // Same website, environment, reason and detail in one request → one row, counted.
  const grouped = new Map();
  for (const r of rejections) {
    const detail = String(r.detail ?? "").slice(0, DETAIL_MAX);
    const key = [r.websiteId, r.environment, r.reason, detail].join("\u0000");
    const row = grouped.get(key) ?? { ...r, detail, count: 0 };
    row.count++;
    grouped.set(key, row);
  }
  const rows = [...grouped.values()];
  const col = (name) => rows.map((r) => r[name]);

  await query(
    `INSERT INTO ingest_rejection ("websiteId", environment, hour, reason, detail, count, "lastAt", message)
     SELECT w, e, $1::timestamptz, r, d, c, $2::timestamptz, m
     FROM unnest($3::text[], $4::"EnvironmentKind"[], $5::"RejectionReason"[], $6::text[], $7::int[], $8::text[]) AS t (w, e, r, d, c, m)
     ON CONFLICT ("websiteId", environment, hour, reason, detail) DO UPDATE
       SET count = ingest_rejection.count + EXCLUDED.count, "lastAt" = EXCLUDED."lastAt", message = EXCLUDED.message`,
    [
      new Date(Math.floor(now / HOUR) * HOUR).toISOString(),
      new Date(now).toISOString(),
      col("websiteId"),
      col("environment"),
      col("reason"),
      col("detail"),
      col("count"),
      col("message"),
    ]
  );
  return rows.length;
}

/** Delete counts older than 30 days (daily cron). */
export async function deleteOldRejections(query, now = Date.now()) {
  const rows = await query(`DELETE FROM ingest_rejection WHERE hour < $1::timestamptz RETURNING 1`, [
    new Date(now - KEEP_DAYS * 24 * HOUR).toISOString(),
  ]);
  return rows.length;
}

/** "events.0.url: Invalid URL" from the schema's first error. */
export function describeErrors(errors) {
  const first = errors?.[0];
  if (!first) return "";
  return first.path ? `${first.path}: ${first.message}` : first.message;
}

/** Site keys mentioned in a raw payload, even one that failed validation. */
export function keysInPayload(payload) {
  const events = Array.isArray(payload?.events) ? payload.events : payload && typeof payload === "object" ? [payload] : [];
  const keys = new Set();
  for (const e of events.slice(0, 50)) {
    if (typeof e?.site_key === "string" && /^pk_(live|test)_[\w-]{24}$/.test(e.site_key)) keys.add(e.site_key);
  }
  return [...keys];
}
