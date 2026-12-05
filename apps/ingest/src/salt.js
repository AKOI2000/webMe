// Today's salt for cookieless visitor IDs, created on first use each UTC day.
import { newSalt } from "./visitor.js";

/** @type {Map<string, string>} day ("2026-12-05") → salt */
const cache = new Map();

export const utcDay = (now) => new Date(now).toISOString().slice(0, 10);

/**
 * @param {(text: string, params: unknown[]) => Promise<any[]>} query
 */
export async function getDailySalt(query, now = Date.now()) {
  const day = utcDay(now);
  const cached = cache.get(day);
  if (cached) return cached;

  // Insert if missing, then read whichever salt won (concurrent isolates agree).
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
  const salt = rows[0].salt;
  cache.clear(); // only today's salt is ever needed
  cache.set(day, salt);
  return salt;
}

/** Delete salts older than 48 hours (run daily by the cron trigger). */
export async function deleteOldSalts(query, now = Date.now()) {
  const cutoff = utcDay(now - 2 * 24 * 60 * 60 * 1000);
  const rows = await query(`DELETE FROM daily_salt WHERE day < $1::date RETURNING day`, [cutoff]);
  return rows.length;
}
