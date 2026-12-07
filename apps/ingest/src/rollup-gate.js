// Lets the database sleep. Neon suspends its compute after ~5 idle minutes, and
// the free plan has 100 compute-hours a month: a rollup every 10 minutes kept it
// awake around the clock (~180 hours). So the 10-minute cron only touches the
// database when events arrived since its last run.
//
// The "something new" flag lives in Workers KV (binding STATE), which costs no
// database time:
//   queue consumer  after storing events, sets the flag if it isn't set
//   cron            if the flag is set: clear it, then rebuild
// Clearing before rebuilding means events stored during a rebuild set it again
// for the next run. KV reads can lag ~60 s behind writes, so as a safety net the
// cron also rebuilds when the last rebuild is SAFETY_HOURS old.
//
// KV writes stay far under the free 1,000/day: at most one flag write per run
// (144/day) plus two by the cron per rebuild. Without a STATE binding, or if KV
// fails, the cron rebuilds every time (the old behaviour).

const PENDING = "rollup:pending";
const LAST = "rollup:last";
export const SAFETY_HOURS = 6;

/**
 * After events are stored: note that rollups are due.
 * @param {KVNamespace | undefined} kv
 */
export async function markPending(kv) {
  if (!kv) return;
  try {
    if ((await kv.get(PENDING)) === null) await kv.put(PENDING, new Date().toISOString());
  } catch (error) {
    console.error("couldn't mark rollups pending (the cron's safety net covers it)", error);
  }
}

/**
 * Should this cron run rebuild? If so, the flag is cleared and the run noted.
 * @param {KVNamespace | undefined} kv
 * @param {number} now ms
 * @returns {Promise<{ run: boolean, reason: string }>}
 */
export async function claimRollup(kv, now) {
  if (!kv) return { run: true, reason: "no STATE binding" };
  try {
    const [pending, last] = await Promise.all([kv.get(PENDING), kv.get(LAST)]);
    const stale = !last || now - Date.parse(last) >= SAFETY_HOURS * 3600_000;
    if (pending === null && !stale) return { run: false, reason: "no new events" };
    await Promise.all([kv.delete(PENDING), kv.put(LAST, new Date(now).toISOString())]);
    return { run: true, reason: pending !== null ? "new events" : `safety net (${SAFETY_HOURS} h)` };
  } catch (error) {
    console.error("rollup gate failed; rebuilding anyway", error);
    return { run: true, reason: "gate failed" };
  }
}
