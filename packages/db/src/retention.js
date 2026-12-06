// Raw event retention (docs/how-we-count.md, "Retention").
//
// Each website keeps raw events for `retentionDays` (30 on the free plan),
// plus one day, so a "last 30 days" report never loses its first local day to
// timezones. Aggregates (visit_session, stats_hourly) are kept: they hold
// counts and daily-salted visitor hashes that can't be linked back to anyone,
// and long-range reports need them. The Worker's daily cron runs this.
//
// Deletes in batches, so no single statement locks or scans for long.

export const RETENTION_MARGIN_DAYS = 1;

/**
 * One batch: deletes up to `limit` expired events, returns how many.
 * @param {number} limit
 */
export function expiredEventsStatement(limit) {
  return {
    text: `WITH doomed AS (
             SELECT e.id FROM event e
             JOIN website w ON w.id = e."websiteId"
             WHERE e."receivedAt" < now() - make_interval(days => w."retentionDays" + ${RETENTION_MARGIN_DAYS})
             LIMIT $1
           ),
           deleted AS (DELETE FROM event WHERE id IN (SELECT id FROM doomed) RETURNING 1)
           SELECT count(*)::int AS n FROM deleted`,
    params: [limit],
  };
}

/**
 * Delete every expired raw event, batch by batch.
 * @param {(text: string, params: unknown[]) => Promise<{ n: number }[]>} query
 * @returns {Promise<number>} events deleted
 */
export async function deleteExpiredEvents(query, { batch = 5000, maxBatches = 400 } = {}) {
  let total = 0;
  for (let i = 0; i < maxBatches; i++) {
    const { text, params } = expiredEventsStatement(batch);
    const [{ n }] = await query(text, params);
    total += n;
    if (n < batch) break;
  }
  return total;
}
