// Rebuild sessions and hourly stats from raw events.
//
//   npm run rollup -w @whoslooking/db                                   the last 26 hours (what the cron does)
//   npm run rollup -w @whoslooking/db -- --from 2026-12-01 --to 2026-12-05
//                                                                       a range of UTC days (to is exclusive)
//   ... --from 2026-12-01T09:00Z --to 2026-12-01T12:00Z                 or of UTC hours
//
// Safe to run any time and as often as you like: each day is rebuilt from the
// raw events in one transaction, and the same events give the same numbers.
// It refuses to start before the oldest raw event (deleted after the website's
// retention period), because rebuilding those hours would empty them; pass
// --force if that's really what you want.
import { parseArgs } from "node:util";
import { fileURLToPath } from "node:url";
import { config as loadEnv } from "dotenv";
import { neon } from "@neondatabase/serverless";
import { rebuildRange, rollingRange, floorHour } from "../src/rollup.js";

loadEnv({ path: fileURLToPath(new URL("../../../.env", import.meta.url)), quiet: true });

const { values } = parseArgs({
  options: { from: { type: "string" }, to: { type: "string" }, force: { type: "boolean", default: false } },
});

if (!process.env.DATABASE_URL) {
  console.error("✖ DATABASE_URL is not set. Add it to the root .env file.");
  process.exit(1);
}

/** "2026-12-01" or any ISO time, read as UTC and rounded down to the hour. */
function parseTime(value, name) {
  const date = new Date(/^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value}T00:00:00Z` : value);
  if (Number.isNaN(date.getTime())) {
    console.error(`✖ --${name} "${value}" isn't a date. Use 2026-12-01 or 2026-12-01T09:00Z.`);
    process.exit(1);
  }
  return floorHour(date);
}

const rolling = rollingRange();
const from = values.from ? parseTime(values.from, "from") : rolling.from;
const to = values.to ? parseTime(values.to, "to") : rolling.to;
if (!(from < to)) {
  console.error("✖ --from must be before --to.");
  process.exit(1);
}

const sql = neon(process.env.DATABASE_URL);

const [{ oldest }] = await sql.query(`SELECT min("receivedAt") AS oldest FROM event`);
if (values.from && !values.force && (!oldest || from < floorHour(oldest))) {
  console.error(
    oldest
      ? `✖ The oldest raw event is from ${new Date(oldest).toISOString()}. Rebuilding before ${floorHour(oldest).toISOString()} would empty those hours.`
      : "✖ There are no raw events, so a rebuild would only delete stats."
  );
  console.error("  Start --from later, or pass --force.");
  process.exit(1);
}

/** @type {import("../src/rollup.js").RunInTransaction} */
const runInTransaction = (statements) => sql.transaction(statements.map((s) => sql.query(s.text, s.params)));

console.log(`Rebuilding ${from.toISOString()} → ${to.toISOString()}`);
const started = Date.now();
const chunks = await rebuildRange(runInTransaction, { from, to });
const [counts] = await sql.query(
  `SELECT (SELECT count(*) FROM visit_session WHERE "startedAt" >= $1 AND "startedAt" < $2)::int AS sessions,
          (SELECT count(*) FROM stats_hourly WHERE hour >= $1 AND hour < $2)::int AS rows`,
  [from.toISOString(), to.toISOString()]
);
console.log(`✔ ${chunks} day(s) rebuilt in ${((Date.now() - started) / 1000).toFixed(1)}s: ${counts.sessions} sessions, ${counts.rows} hourly rows`);
