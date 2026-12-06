// Rollup tests against real Postgres (PGlite, in-process). Every migration is
// applied, so the SQL under test is exactly what runs on Neon.
import { test, before } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { PGlite } from "@electric-sql/pglite";
import { rollupStatements, rebuildRange, rollingRange, floorHour } from "../src/rollup.js";
import { deleteExpiredEvents } from "../src/retention.js";

const MIN = 60 * 1000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;
const T0 = Date.parse("2026-12-01T00:00:00Z");
const at = (minutes) => new Date(T0 + minutes * MIN);

/** @type {PGlite} */
let db;

before(async () => {
  db = new PGlite();
  const dir = fileURLToPath(new URL("../prisma/migrations/", import.meta.url));
  for (const name of readdirSync(dir).filter((n) => /^\d/.test(n)).sort()) {
    await db.exec(readFileSync(`${dir}${name}/migration.sql`, "utf8"));
  }
  await db.query(`INSERT INTO workspace (id, name, slug, "updatedAt") VALUES ('ws', 'Test', 'test', now())`);
});

/** RunInTransaction for PGlite. */
const run = (statements) =>
  db.transaction(async (tx) => {
    for (const s of statements) await tx.query(s.text, s.params);
  });

let siteCount = 0;
async function newSite() {
  const id = `site${++siteCount}`;
  await db.query(`INSERT INTO website (id, "workspaceId", name, domain, "updatedAt") VALUES ($1, 'ws', $1, $2, now())`, [id, `${id}.example.com`]);
  return id;
}

let nextVisitor = 0;
const newVisitor = () => `v${++nextVisitor}`;

/**
 * Insert events. Each: { site, visitor, at: Date, type?, path?, name?, env?, debug?, clientAt?, referrerHost?, utmSource?, ref?, utmMedium?, utmCampaign?, country?, browser?, os?, deviceType? }
 */
async function insert(events) {
  for (const e of events) {
    await db.query(
      `INSERT INTO event ("websiteId", environment, "receivedAt", "clientAt", type, name, hostname, path, "visitorId",
         "referrerHost", "utmSource", ref, "utmMedium", "utmCampaign", country, browser, os, "deviceType", debug)
       VALUES ($1, $2, $3, $4, $5, $6, 'example.com', $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18)`,
      [
        e.site, e.env ?? "production", e.at, e.clientAt ?? null, e.type ?? "pageview",
        (e.type ?? "pageview") === "custom" ? (e.name ?? "click") : null, e.path ?? "/", e.visitor,
        e.referrerHost ?? null, e.utmSource ?? null, e.ref ?? null, e.utmMedium ?? null, e.utmCampaign ?? null,
        e.country ?? null, e.browser ?? null, e.os ?? null, e.deviceType ?? "desktop", e.debug ?? false,
      ]
    );
  }
}

const rows = async (text, params = []) => (await db.query(text, params)).rows;
const sessionsOf = (site) =>
  rows(
    `SELECT "visitorId", environment, "startedAt", "endedAt", "durationSeconds", pageviews, "customEvents", bounce,
            "entryPath", "exitPath", source, "deviceType"
     FROM visit_session WHERE "websiteId" = $1 ORDER BY "startedAt", "visitorId"`,
    [site]
  );
const rebuildDay = () => rebuildRange(run, { from: new Date(T0 - DAY), to: new Date(T0 + 4 * DAY) });

// ── Session rules ──────────────────────────────────────────────────────────

test("a gap over 30 minutes starts a new session; exactly 30 doesn't", async () => {
  const site = await newSite();
  const v = newVisitor();
  // 0, 10, 40 (gap 30: same), 71 (gap 31: new), 72
  await insert([0, 10, 40, 71, 72].map((m, i) => ({ site, visitor: v, at: at(m), path: `/p${i}` })));
  await rebuildDay();
  const s = await sessionsOf(site);
  assert.equal(s.length, 2);
  assert.deepEqual(
    s.map((x) => [x.pageviews, x.durationSeconds, x.entryPath, x.exitPath, x.bounce]),
    [
      [3, 40 * 60, "/p0", "/p2", false],
      [2, 60, "/p3", "/p4", false],
    ]
  );
});

test("bounce is one page view and no custom events; duration of a one-event session is 0", async () => {
  const site = await newSite();
  const [a, b, c] = [newVisitor(), newVisitor(), newVisitor()];
  await insert([
    { site, visitor: a, at: at(0) }, // bounce
    { site, visitor: b, at: at(0) },
    { site, visitor: b, at: at(2), type: "custom", name: "signup" }, // not a bounce
    { site, visitor: c, at: at(5), type: "custom" }, // custom only: no entry page, not a bounce
  ]);
  await rebuildDay();
  const s = Object.fromEntries((await sessionsOf(site)).map((x) => [x.visitorId, x]));
  assert.equal(s[a].bounce, true);
  assert.equal(s[a].durationSeconds, 0);
  assert.equal(s[b].bounce, false);
  assert.equal(s[b].customEvents, 1);
  assert.equal(s[c].bounce, false);
  assert.equal(s[c].entryPath, null);
});

test("source comes from the first page view: utm_source, then ref, then referrer, then Direct", async () => {
  const site = await newSite();
  const [a, b, c, d, e] = [newVisitor(), newVisitor(), newVisitor(), newVisitor(), newVisitor()];
  await insert([
    { site, visitor: a, at: at(0), utmSource: "newsletter", ref: "ignored", referrerHost: "google.com" },
    { site, visitor: b, at: at(0), ref: "producthunt", referrerHost: "google.com" },
    { site, visitor: c, at: at(0), referrerHost: "google.co.uk" },
    { site, visitor: d, at: at(0) },
    // A custom event before the first page view doesn't decide the source.
    { site, visitor: e, at: at(0), type: "custom", utmSource: "wrong" },
    { site, visitor: e, at: at(1), referrerHost: "news.ycombinator.com" },
    { site, visitor: e, at: at(2), utmSource: "later" },
  ]);
  await rebuildDay();
  const s = Object.fromEntries((await sessionsOf(site)).map((x) => [x.visitorId, x.source]));
  assert.deepEqual(s, { [a]: "newsletter", [b]: "producthunt", [c]: "Google", [d]: "Direct / None", [e]: "Hacker News" });
});

test("debug events are left out; environments are kept apart", async () => {
  const site = await newSite();
  const v = newVisitor();
  await insert([
    { site, visitor: v, at: at(0), debug: true },
    { site, visitor: v, at: at(1), env: "production" },
    { site, visitor: v, at: at(2), env: "development" },
    { site, visitor: v, at: at(3), env: "development", debug: true },
  ]);
  await rebuildDay();
  const s = await sessionsOf(site);
  assert.deepEqual(s.map((x) => [x.environment, x.pageviews]).sort(), [["development", 1], ["production", 1]]);
  const totals = await rows(`SELECT environment, pageviews FROM stats_hourly WHERE "websiteId" = $1 AND dimension = 'total' ORDER BY 1`, [site]);
  assert.deepEqual(totals.map((r) => [r.environment, r.pageviews]), [["production", 1], ["development", 1]]);
});

test("events that arrived together are ordered by the client clock", async () => {
  const site = await newSite();
  const v = newVisitor();
  // One batch: same server time, client times say /first came first.
  await insert([
    { site, visitor: v, at: at(0), clientAt: at(-0.2), path: "/second" },
    { site, visitor: v, at: at(0), clientAt: at(-0.5), path: "/first" },
  ]);
  await rebuildDay();
  const [s] = await sessionsOf(site);
  assert.equal(s.entryPath, "/first");
  assert.equal(s.exitPath, "/second");
});

test("identified sessions carry on past midnight and belong to the day they started", async () => {
  const site = await newSite();
  const v = newVisitor();
  await insert([24 * 60 - 10, 24 * 60 + 5, 24 * 60 + 20].map((m) => ({ site, visitor: v, at: at(m) })));
  await rebuildDay();
  const s = await sessionsOf(site);
  assert.equal(s.length, 1);
  assert.equal(s[0].pageviews, 3);
  assert.equal(new Date(s[0].startedAt).toISOString(), at(24 * 60 - 10).toISOString());
  const [h] = await rows(`SELECT hour, sessions FROM stats_hourly WHERE "websiteId" = $1 AND dimension = 'total' AND sessions > 0`, [site]);
  assert.equal(new Date(h.hour).toISOString(), "2026-12-01T23:00:00.000Z");
});

test("friendly source names", async () => {
  const cases = {
    "google.com": "Google", "google.co.uk": "Google", "news.google.com": "Google", "gemini.google.com": "Gemini",
    "m.facebook.com": "Facebook", "t.co": "X (Twitter)", "x.com": "X (Twitter)", "old.reddit.com": "Reddit",
    "chatgpt.com": "ChatGPT", "duckduckgo.com": "DuckDuckGo", "notgoogle.com": "notgoogle.com",
    "blog.example.org": "blog.example.org", "": null,
  };
  for (const [host, name] of Object.entries(cases)) {
    const [r] = await rows(`SELECT whoslooking_source_name($1) AS name`, [host]);
    assert.equal(r.name, name, host);
  }
});

test("rejects ranges that aren't on the hour", () => {
  assert.throws(() => rollupStatements({ from: at(5), to: at(120) }), /on the hour/);
  assert.throws(() => rollupStatements({ from: at(120), to: at(60) }), /before/);
  assert.deepEqual(rollingRange(Date.parse("2026-12-05T10:42:00Z")), {
    from: new Date("2026-12-04T08:00:00Z"),
    to: new Date("2026-12-05T11:00:00Z"),
  });
  assert.equal(floorHour("2026-12-05T10:42:13.5Z").toISOString(), "2026-12-05T10:00:00.000Z");
});

// ── Consistency: rollups == raw counts, on a seeded random dataset ─────────

function rng(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Three days of events for two sites: bursts with gaps near 30 minutes, batches, debug, all sources. */
function generate(sites, seed = 42) {
  const r = rng(seed);
  const pick = (list) => list[Math.floor(r() * list.length)];
  const events = [];
  for (const site of sites) {
    for (let i = 0; i < 40; i++) {
      const visitor = newVisitor();
      const env = r() < 0.2 ? "development" : "production";
      const device = pick(["desktop", "mobile", "tablet", "unknown"]);
      const country = pick(["NG", "GB", "US", null]);
      let t = T0 + Math.floor(r() * 3 * DAY);
      const visits = 1 + Math.floor(r() * 4);
      for (let v = 0; v < visits; v++) {
        const touch = pick([{}, { utmSource: "newsletter", utmMedium: "email" }, { ref: "producthunt" }, { referrerHost: pick(["google.com", "google.de", "t.co", "blog.example.org"]) }]);
        const n = 1 + Math.floor(r() * 6);
        for (let k = 0; k < n; k++) {
          const custom = k > 0 && r() < 0.3;
          const e = {
            site, visitor, env, at: new Date(t), country, deviceType: device, browser: pick(["Chrome", "Safari", null]), os: pick(["Windows", "iOS", null]),
            type: custom ? "custom" : "pageview", path: pick(["/", "/pricing", "/docs", "/blog/a"]), name: pick(["signup", "click"]),
            debug: r() < 0.05, ...(k === 0 ? touch : {}),
          };
          if (r() < 0.2) e.clientAt = new Date(t - Math.floor(r() * 500)); // part of a batch
          events.push(e);
          // Within a visit: mostly short gaps, some right at the 30-minute edge.
          t += pick([0, 5_000, 60_000, 10 * MIN, 29 * MIN, 30 * MIN]);
        }
        t += pick([30 * MIN + 1, 31 * MIN, 2 * HOUR, 9 * HOUR]);
      }
    }
  }
  return events;
}

/** The session rules again, in plain JS: the reference the SQL must match. */
function referenceSessions(events) {
  const byVisit = new Map();
  events.forEach((e, id) => {
    if (e.debug) return;
    const key = `${e.site}|${e.env}|${e.visitor}`;
    if (!byVisit.has(key)) byVisit.set(key, []);
    byVisit.get(key).push({ ...e, id });
  });
  const sessions = [];
  for (const list of byVisit.values()) {
    list.sort((a, b) => a.at - b.at || (a.clientAt ?? Infinity) - (b.clientAt ?? Infinity) || a.id - b.id);
    let current;
    for (const e of list) {
      if (!current || e.at - current.last > 30 * MIN) sessions.push((current = { site: e.site, start: e.at, last: e.at, events: [] }));
      current.last = e.at;
      current.events.push(e);
    }
  }
  return sessions.map((s) => {
    const views = s.events.filter((e) => e.type === "pageview");
    const customs = s.events.length - views.length;
    const touch = views[0] ?? s.events[0];
    return {
      site: s.site,
      duration: Math.floor((s.last - s.start) / 1000),
      pageviews: views.length,
      bounce: views.length === 1 && customs === 0,
      entry: views[0]?.path ?? null,
      source: touch.utmSource ?? touch.ref ?? { "google.com": "Google", "google.de": "Google", "t.co": "X (Twitter)" }[touch.referrerHost] ?? touch.referrerHost ?? "Direct / None",
    };
  });
}

test("consistency: sessions match the reference, and rollups add up to the raw counts", async () => {
  const sites = [await newSite(), await newSite()];
  const events = generate(sites);
  await insert(events);
  const range = { from: new Date(T0 - DAY), to: new Date(T0 + 5 * DAY) };
  await rebuildRange(run, range);

  const ref = referenceSessions(events);
  const scope = [sites];
  const [sql] = await rows(
    `SELECT count(*)::int AS sessions, sum(bounce::int)::int AS bounces, sum("durationSeconds")::int AS duration, sum(pageviews)::int AS pageviews
     FROM visit_session WHERE "websiteId" = ANY($1)`,
    scope
  );
  assert.deepEqual(sql, {
    sessions: ref.length,
    bounces: ref.filter((s) => s.bounce).length,
    duration: ref.reduce((a, s) => a + s.duration, 0),
    pageviews: ref.reduce((a, s) => a + s.pageviews, 0),
  });

  const count = (list, key) => list.reduce((m, s) => ((m[s[key]] = (m[s[key]] ?? 0) + 1), m), {});
  const bySource = await rows(`SELECT source, count(*)::int AS n FROM visit_session WHERE "websiteId" = ANY($1) GROUP BY 1`, scope);
  assert.deepEqual(Object.fromEntries(bySource.map((r) => [r.source, r.n])), count(ref, "source"));

  // Rollup totals == raw events (debug excluded).
  const [raw] = await rows(
    `SELECT count(*) FILTER (WHERE type = 'pageview')::int AS pageviews, count(*) FILTER (WHERE type = 'custom')::int AS custom
     FROM event WHERE "websiteId" = ANY($1) AND NOT debug`,
    scope
  );
  const sum = async (dimension, column) =>
    (await rows(`SELECT coalesce(sum("${column}"), 0)::int AS n FROM stats_hourly WHERE "websiteId" = ANY($1) AND dimension = $2`, [sites, dimension]))[0].n;

  assert.equal(await sum("total", "pageviews"), raw.pageviews);
  assert.equal(await sum("page", "pageviews"), raw.pageviews);
  assert.equal(await sum("total", "customEvents"), raw.custom);
  assert.equal(await sum("event", "customEvents"), raw.custom);
  assert.equal(await sum("total", "sessions"), ref.length);
  assert.equal(await sum("total", "bounces"), sql.bounces);
  assert.equal(await sum("total", "durationSeconds"), sql.duration);
  assert.equal(await sum("page", "entries"), ref.filter((s) => s.entry).length);
  assert.equal(await sum("page", "exits"), ref.filter((s) => s.entry).length);
  // Every session dimension splits the same sessions, page views and bounces.
  for (const dimension of ["source", "utm_medium", "utm_campaign", "country", "device", "browser", "os"]) {
    assert.equal(await sum(dimension, "sessions"), ref.length, dimension);
    assert.equal(await sum(dimension, "pageviews"), raw.pageviews, dimension);
    assert.equal(await sum(dimension, "bounces"), sql.bounces, dimension);
  }

  // Deterministic: a second rebuild, or one big transaction instead of daily
  // chunks, gives identical rows.
  const snapshot = () => rows(`SELECT * FROM stats_hourly WHERE "websiteId" = ANY($1) ORDER BY hour, environment, "websiteId", dimension, value`, scope);
  const first = await snapshot();
  assert.ok(first.length > 100);
  await rebuildRange(run, range);
  assert.deepEqual(await snapshot(), first);
  await run(rollupStatements(range));
  assert.deepEqual(await snapshot(), first);

  // The cron's rolling rebuild leaves closed hours alone, even once their raw
  // events are gone, and gives the same numbers for the hours it rebuilds.
  const now = T0 + 2 * DAY + 30 * MIN;
  const { from } = rollingRange(now);
  await db.query(`DELETE FROM event WHERE "websiteId" = ANY($1) AND "receivedAt" < $2`, [sites, new Date(from.getTime() - HOUR)]);
  await run(rollupStatements(rollingRange(now)));
  const after = await snapshot();
  const iso = (r) => new Date(r.hour).toISOString();
  const closed = (list) => list.filter((r) => new Date(r.hour) < from);
  assert.ok(closed(first).length > 0);
  assert.deepEqual(closed(after), closed(first), "closed hours unchanged");
  const window = (list) => list.filter((r) => new Date(r.hour) >= from && new Date(r.hour) < rollingRange(now).to).map((r) => ({ ...r, hour: iso(r) }));
  assert.deepEqual(window(after), window(first), "rebuilt hours match the full rebuild");
});

test("rollup_state: rolling runs mark reports fresh, backfills of past days don't", async () => {
  await db.query(`DELETE FROM rollup_state`);
  await rebuildRange(run, { from: new Date(T0), to: new Date(T0 + DAY) }); // 2026-12-01, in the past
  assert.equal((await db.query(`SELECT * FROM rollup_state`)).rows.length, 0);

  await run(rollupStatements(rollingRange(Date.now())));
  const [first] = (await db.query(`SELECT "rebuiltAt" FROM rollup_state WHERE id = 'stats'`)).rows;
  assert.ok(Math.abs(new Date(first.rebuiltAt).getTime() - Date.now()) < 60 * 1000);

  await run(rollupStatements(rollingRange(Date.now())));
  assert.equal((await db.query(`SELECT * FROM rollup_state`)).rows.length, 1, "one row, updated in place");
});

test("retention: raw events past the website's retention (+1 day) are deleted, in batches; rollups stay", async () => {
  const short = await newSite();
  const long = await newSite();
  await db.query(`UPDATE website SET "retentionDays" = 30 WHERE id = $1`, [short]);
  await db.query(`UPDATE website SET "retentionDays" = 90 WHERE id = $1`, [long]);
  const daysAgo = (d) => new Date(Date.now() - d * DAY);
  const v = newVisitor();
  await insert([
    { site: short, visitor: v, at: daysAgo(40) }, // expired
    { site: short, visitor: v, at: daysAgo(32) }, // expired
    { site: short, visitor: v, at: daysAgo(30.5) }, // inside the 1-day margin: kept
    { site: short, visitor: v, at: daysAgo(1) },
    { site: long, visitor: v, at: daysAgo(40) }, // its retention is 90 days: kept
  ]);
  const from = floorHour(daysAgo(41));
  await rebuildRange(run, { from, to: floorHour(daysAgo(31)) });
  const statsBefore = await rows(`SELECT count(*)::int AS n FROM stats_hourly WHERE "websiteId" = $1`, [short]);

  const query = async (text, params) => (await db.query(text, params)).rows;
  const deleted = await deleteExpiredEvents(query, { batch: 1 }); // batch of 1: proves the loop
  assert.equal(deleted, 2);
  const left = await rows(`SELECT "websiteId", count(*)::int AS n FROM event WHERE "websiteId" IN ($1, $2) GROUP BY 1 ORDER BY 1`, [short, long]);
  const byId = Object.fromEntries(left.map((r) => [r.websiteId, r.n]));
  assert.deepEqual([byId[short], byId[long]], [2, 1]); // short: 30.5 and 1 day old remain
  const statsAfter = await rows(`SELECT count(*)::int AS n FROM stats_hourly WHERE "websiteId" = $1`, [short]);
  assert.equal(statsAfter[0].n, statsBefore[0].n, "aggregates are kept");
  assert.ok(statsAfter[0].n > 0);
  assert.equal(await deleteExpiredEvents(query), 0, "nothing left to delete");
});
