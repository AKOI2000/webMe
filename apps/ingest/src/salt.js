// Today's salt for cookieless visitor IDs, created on first use each UTC day.
import { newSalt } from "./visitor.js";

/** @type {Map<string, Promise<string>>} day ("2026-12-05") → salt (one lookup per day, shared by concurrent requests) */
const cache = new Map();

export const utcDay = (now) => new Date(now).toISOString().slice(0, 10);

/**
 * @param {(text: string, params: unknown[]) => Promise<any[]>} query
 */
export function getDailySalt(query, now = Date.now()) {
  const day = utcDay(now);
  let salt = cache.get(day);
  if (!salt) {
    salt = loadSalt(query, day);
    cache.clear(); // only today's salt is ever needed
    cache.set(day, salt);
    salt.catch(() => cache.delete(day)); // a failed lookup is retried by the next request
  }
  return salt;
}

async function loadSalt(query, day) {
  // Insert if missing, then read whichever salt won.
  const rows = await query(
    `WITH inserted AS (
       INSERT INTO daily_salt (day, salt) VALUES ($1::date, $2)
       ON CONFLICT (day) DO NOTHING
       RETURNING salt
     )
     SELECT salt FROM inserted
     UNION ALL
     SELECT salt FROM daily_salt WHERE day = $1::date
     LIMIT 1`,
    [day, newSalt()]
  );
  if (rows[0]) return rows[0].salt;
  // Another isolate inserted it at the same moment: our insert waited for theirs
  // and did nothing, but this statement's snapshot predates their commit, so it
  // saw no row. A new statement sees it.
  const [winner] = await query(`SELECT salt FROM daily_salt WHERE day = $1::date`, [day]);
  if (!winner) throw new Error(`no salt for ${day}`);
  return winner.salt;
}

/** Delete salts older than 48 hours (run daily by the cron trigger). */
export async function deleteOldSalts(query, now = Date.now()) {
  const cutoff = utcDay(now - 2 * 24 * 60 * 60 * 1000);
  const rows = await query(`DELETE FROM daily_salt WHERE day < $1::date RETURNING day`, [cutoff]);
  return rows.length;
}
