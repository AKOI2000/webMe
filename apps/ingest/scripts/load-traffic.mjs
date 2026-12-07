// Load test for the ingestion Worker: sends realistic page views (and some
// custom events) at a set concurrency, then checks the database stored every
// accepted event: nothing dropped, nothing doubled.
//
//   npm run load-test -w @whoslooking/ingest -- --key pk_test_… [options]
//
//   --key          a development site key (Install page of a website)
//   --url          the Worker (default http://localhost:8787)
//   --requests     how many requests to send (default 2000)
//   --concurrency  how many at once (default 25)
//   --events-every every Nth request also carries 3 custom events (default 10)
//
// Reads DATABASE_URL from the root .env to count what was stored. Each run tags
// its pages with a unique path prefix (/load-<run>…), so counts are exact even
// with other traffic. Run it against the local Worker (`npm run dev` in
// apps/ingest); the events land in the website's development data, which
// "Delete collected data" on its Settings page removes.
//
// The Worker allows 600 requests a minute per IP (src/limits.js). Locally every
// request comes from one IP, so the default run paces itself under that; 429s
// are counted separately and never treated as drops.

import { readFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { parse } from "dotenv";
import { neon } from "@neondatabase/serverless";

const { values: args } = parseArgs({
  options: {
    key: { type: "string" },
    url: { type: "string", default: "http://localhost:8787" },
    requests: { type: "string", default: "2000" },
    concurrency: { type: "string", default: "25" },
    "events-every": { type: "string", default: "10" },
  },
});
if (!args.key) {
  console.error("Pass a development site key: --key pk_test_…");
  process.exit(1);
}
const REQUESTS = Number(args.requests);
const CONCURRENCY = Number(args.concurrency);
const EVENTS_EVERY = Number(args["events-every"]);
const ENDPOINT = new URL("/e", args.url).toString();
const RUN = Date.now().toString(36);
const env = parse(readFileSync(new URL("../../../.env", import.meta.url)));
const sql = neon(env.DATABASE_URL);

// A spread of browsers, pages and referrers, so visitors and breakdowns look real.
const AGENTS = [
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Safari/537.36",
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Safari/605.1.15",
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1",
  "Mozilla/5.0 (X11; Linux x86_64; rv:140.0) Gecko/20100101 Firefox/140.0",
  "Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Mobile Safari/537.36",
];
const PAGES = ["", "pricing", "docs/install", "blog/cookieless", "about", "docs/api"];
const REFERRERS = ["", "", "https://www.google.com/", "https://news.ycombinator.com/", "https://github.com/"];
const pick = (list, i) => list[i % list.length];

function body(i) {
  // Visitor identity comes from IP + user agent, so vary the agent's version.
  const url = `http://localhost:3000/load-${RUN}/${pick(PAGES, i * 7)}`;
  const events = [{ type: "pageview", site_key: args.key, url, referrer: pick(REFERRERS, i * 3) || undefined }];
  if (EVENTS_EVERY > 0 && i % EVENTS_EVERY === 0) {
    for (const name of ["signup_started", "plan_selected", "signup_completed"]) {
      events.push({ type: "custom", name, site_key: args.key, url, props: { plan: pick(["free", "pro"], i) } });
    }
  }
  return { agent: `${pick(AGENTS, i)} LoadTest/${i % 400}`, payload: JSON.stringify({ v: 1, events }), events: events.length };
}

const stats = { sent: 0, accepted: 0, events: 0, rateLimited: 0, failed: 0, statuses: {}, latencies: [] };
// Pace under the per-IP limit (600/min) unless asked for more than that.
const minGapMs = REQUESTS > 550 ? 60_000 / 550 : 0;

async function send(i) {
  const { agent, payload, events } = body(i);
  const started = performance.now();
  try {
    const res = await fetch(ENDPOINT, { method: "POST", headers: { "Content-Type": "text/plain", "User-Agent": agent }, body: payload });
    stats.latencies.push(performance.now() - started);
    stats.statuses[res.status] = (stats.statuses[res.status] ?? 0) + 1;
    if (res.status === 202) {
      const data = await res.json();
      stats.accepted++;
      stats.events += data.accepted ?? events;
    } else if (res.status === 429) stats.rateLimited++;
    else stats.failed++;
  } catch {
    stats.failed++;
  }
}

async function countStored() {
  const [row] = await sql.query(`SELECT count(*)::int AS n FROM event WHERE path = $1 OR path LIKE $2`, [`/load-${RUN}`, `/load-${RUN}/%`]);
  return row.n;
}

const sizesSql = `SELECT relname AS name, pg_total_relation_size(c.oid)::bigint AS bytes FROM pg_class c WHERE relname IN ('event', 'visit_session', 'stats_hourly')`;
const before = Object.fromEntries((await sql.query(sizesSql)).map((r) => [r.name, Number(r.bytes)]));

console.log(`run ${RUN}: ${REQUESTS} requests, ${CONCURRENCY} at a time → ${ENDPOINT}`);
const started = performance.now();
let next = 0;
let lastStart = 0;
await Promise.all(
  Array.from({ length: CONCURRENCY }, async () => {
    while (next < REQUESTS) {
      const i = next++;
      if (minGapMs) {
        const wait = lastStart + minGapMs - performance.now();
        lastStart = Math.max(performance.now(), lastStart + minGapMs);
        if (wait > 0) await new Promise((r) => setTimeout(r, wait));
      }
      stats.sent++;
      await send(i);
    }
  })
);
const seconds = (performance.now() - started) / 1000;

// Wait for the queue to drain: stop when the count matches, or stops moving for 30 s.
let stored = 0;
let lastChange = Date.now();
while (Date.now() - lastChange < 30_000) {
  const n = await countStored();
  if (n !== stored) {
    stored = n;
    lastChange = Date.now();
  }
  if (stored >= stats.events) break;
  await new Promise((r) => setTimeout(r, 1000));
}
const after = Object.fromEntries((await sql.query(sizesSql)).map((r) => [r.name, Number(r.bytes)]));
const [{ avg }] = await sql.query(`SELECT avg(pg_column_size(e.*))::int AS avg FROM event e WHERE path = $1 OR path LIKE $2`, [`/load-${RUN}`, `/load-${RUN}/%`]);

const sorted = stats.latencies.sort((a, b) => a - b);
const pct = (p) => Math.round(sorted[Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length))] ?? 0);
const growth = after.event - before.event;

console.log(`
Requests      ${stats.sent} in ${seconds.toFixed(1)} s (${(stats.sent / seconds).toFixed(0)}/s)
Statuses      ${Object.entries(stats.statuses).map(([s, n]) => `${s}: ${n}`).join(", ")}
Latency       p50 ${pct(50)} ms, p95 ${pct(95)} ms, p99 ${pct(99)} ms
Accepted      ${stats.events} events in ${stats.accepted} requests (${stats.rateLimited} rate-limited, ${stats.failed} failed)
Stored        ${stored} events  ${stored === stats.events ? "✓ nothing dropped or doubled" : `✗ expected ${stats.events}`}
Queue ops     ~${stats.accepted * 3} (one message per accepted request × write, read, delete)
Row size      ~${avg} bytes per event (data only)
Table growth  event +${(growth / 1024).toFixed(0)} KB (~${stored ? Math.round(growth / stored) : 0} bytes per event with indexes; Postgres grows in pages, so small runs are rough)
`);
process.exit(stored === stats.events ? 0 : 1);
