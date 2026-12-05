// Made-up visits for trying out reports, written to a website's DEVELOPMENT
// environment only (production reports are never touched). Every demo visitor
// ID starts with "demo_", so --remove deletes exactly what this added.
//
//   npm run demo-data -w @whoslooking/db -- --website <id> [--days 30]
//   npm run demo-data -w @whoslooking/db -- --website <id> --remove
//
// The website id is in its dashboard URL: /dashboard/websites/<id>.
// Afterwards it rebuilds sessions and hourly stats for the affected days.
import { parseArgs } from "node:util";
import { randomBytes } from "node:crypto";
import { fileURLToPath } from "node:url";
import { config as loadEnv } from "dotenv";
import { neon } from "@neondatabase/serverless";
import { rebuildRange, floorHour } from "../src/rollup.js";

loadEnv({ path: fileURLToPath(new URL("../../../.env", import.meta.url)), quiet: true });

const { values } = parseArgs({
  options: { website: { type: "string" }, days: { type: "string", default: "30" }, remove: { type: "boolean", default: false } },
});
if (!values.website) {
  console.error("✖ Pass --website <id> (it's in the website's dashboard URL).");
  process.exit(1);
}
if (!process.env.DATABASE_URL) {
  console.error("✖ DATABASE_URL is not set. Add it to the root .env file.");
  process.exit(1);
}

const sql = neon(process.env.DATABASE_URL);
const [website] = await sql.query(`SELECT id, name, domain FROM website WHERE id = $1`, [values.website]);
if (!website) {
  console.error(`✖ No website with id "${values.website}".`);
  process.exit(1);
}

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;
const now = Date.now();
/** @type {import("../src/rollup.js").RunInTransaction} */
const run = (statements) => sql.transaction(statements.map((s) => sql.query(s.text, s.params)));
const rebuild = async (from) => {
  const chunks = await rebuildRange(run, { from: floorHour(from), to: new Date(floorHour(now).getTime() + HOUR) });
  console.log(`✔ Rebuilt reports for ${chunks} day(s).`);
};

if (values.remove) {
  const [{ first }] = await sql.query(
    `SELECT min("receivedAt") AS first FROM event WHERE "websiteId" = $1 AND environment = 'development' AND "visitorId" LIKE 'demo\\_%'`,
    [website.id]
  );
  if (!first) {
    console.log(`Nothing to remove: ${website.name} has no demo data.`);
    process.exit(0);
  }
  const deleted = await sql.query(
    `DELETE FROM event WHERE "websiteId" = $1 AND environment = 'development' AND "visitorId" LIKE 'demo\\_%' RETURNING 1`,
    [website.id]
  );
  console.log(`✔ Removed ${deleted.length} demo events from ${website.name} (development).`);
  await rebuild(first);
  process.exit(0);
}

// ── Generate ───────────────────────────────────────────────────────────────

const days = Math.min(90, Math.max(1, Number(values.days) || 30));
const pick = (weighted) => {
  const total = weighted.reduce((a, [, w]) => a + w, 0);
  let r = Math.random() * total;
  for (const [value, w] of weighted) if ((r -= w) < 0) return value;
  return weighted.at(-1)[0];
};
const between = (min, max) => min + Math.random() * (max - min);

const PAGES = [["/", 40], ["/pricing", 12], ["/docs", 12], ["/docs/install", 8], ["/blog/launch", 14], ["/blog/privacy-first", 6], ["/about", 5], ["/changelog", 3]];
const TITLES = { "/": "Home", "/pricing": "Pricing", "/docs": "Docs", "/docs/install": "Install", "/blog/launch": "We launched", "/blog/privacy-first": "Privacy first", "/about": "About", "/changelog": "Changelog" };
const SOURCES = [
  [{}, 34],
  [{ referrerHost: "google.com" }, 22],
  [{ referrerHost: "google.co.uk" }, 3],
  [{ utmSource: "newsletter", utmMedium: "email", utmCampaign: "december-update" }, 7],
  [{ referrerHost: "t.co" }, 6],
  [{ referrerHost: "news.ycombinator.com" }, 5],
  [{ referrerHost: "github.com" }, 5],
  [{ referrerHost: "reddit.com" }, 4],
  [{ referrerHost: "linkedin.com" }, 4],
  [{ referrerHost: "chatgpt.com" }, 4],
  [{ ref: "producthunt" }, 3],
  [{ utmSource: "x", utmMedium: "social", utmCampaign: "launch-week" }, 3],
];
const COUNTRIES = [["US", 30], ["NG", 15], ["GB", 12], ["DE", 8], ["IN", 8], ["CA", 6], ["FR", 5], ["BR", 4], ["NL", 3], ["KE", 3], ["ZA", 2], ["AU", 2], [null, 2]];
const DEVICES = {
  desktop: { weight: 60, width: [1280, 1920], browsers: [[["Chrome", "Windows"], 40], [["Chrome", "macOS"], 15], [["Safari", "macOS"], 15], [["Firefox", "Windows"], 8], [["Firefox", "Linux"], 5], [["Edge", "Windows"], 17]] },
  mobile: { weight: 35, width: [360, 430], browsers: [[["Mobile Safari", "iOS"], 55], [["Chrome Mobile", "Android"], 45]] },
  tablet: { weight: 4, width: [768, 1024], browsers: [[["Mobile Safari", "iOS"], 70], [["Chrome", "Android"], 30]] },
};
// Busier in the afternoon and evening (UTC), quieter at night.
const HOURS = Array.from({ length: 24 }, (_, h) => [h, h < 6 ? 1 : h < 9 ? 3 : h < 18 ? 6 : h < 22 ? 5 : 2]);

const rows = [];
const start = floorHour(now - days * DAY).getTime();
for (let day = 0; day <= days; day++) {
  const dayStart = Math.floor((start + day * DAY) / DAY) * DAY;
  const weekday = new Date(dayStart).getUTCDay();
  const visitors = Math.round(70 * (weekday === 0 || weekday === 6 ? 0.6 : 1) * (0.7 + (day / days) * 0.6) * between(0.85, 1.15));
  for (let v = 0; v < visitors; v++) {
    const visitorId = `demo_${randomBytes(8).toString("hex")}`;
    const deviceType = pick(Object.entries(DEVICES).map(([k, d]) => [k, d.weight]));
    const device = DEVICES[deviceType];
    const [browser, os] = pick(device.browsers);
    const country = pick(COUNTRIES);
    const screenWidth = Math.round(between(...device.width));
    const visits = Math.random() < 0.15 ? 2 : 1;
    let t = dayStart + pick(HOURS) * HOUR + Math.random() * HOUR;
    for (let s = 0; s < visits; s++) {
      const touch = pick(SOURCES);
      const views = Math.random() < 0.42 ? 1 : Math.round(between(2, 6));
      let path = pick(PAGES);
      for (let i = 0; i < views; i++) {
        if (t > now) break;
        const base = { visitorId, deviceType, browser, os, country, screenWidth, path, at: t };
        rows.push({ ...base, type: "pageview", ...(i === 0 ? touch : {}) });
        // A few custom events, where they'd happen.
        const event = path === "/pricing" && Math.random() < 0.18 ? ["signup", { plan: pick([["pro", 2], ["free", 3]]) }]
          : path === "/docs/install" && Math.random() < 0.45 ? ["copy_snippet", { framework: pick([["html", 1], ["nextjs", 1]]) }]
          : Math.random() < 0.04 ? ["outbound_click", { host: "github.com" }]
          : null;
        if (event && views > 1) rows.push({ ...base, at: t + between(5_000, 40_000), type: "custom", name: event[0], props: event[1] });
        t += between(15_000, 4 * 60_000);
        path = pick(PAGES);
      }
      t += between(2 * HOUR, 8 * HOUR); // next visit, well after the 30-minute gap
    }
  }
}

const COLUMNS = ["receivedAt", "type", "name", "path", "title", "referrerHost", "utmSource", "utmMedium", "utmCampaign", "ref", "visitorId", "country", "browser", "os", "deviceType", "screenWidth", "props"];
const TYPES = ["timestamptz", '"EventType"', "text", "text", "text", "text", "text", "text", "text", "text", "text", "char(2)", "text", "text", '"DeviceType"', "int", "jsonb"];
const columnOf = {
  receivedAt: (r) => new Date(r.at).toISOString(),
  type: (r) => r.type,
  name: (r) => r.name ?? null,
  path: (r) => r.path,
  title: (r) => TITLES[r.path] ?? null,
  referrerHost: (r) => r.referrerHost ?? null,
  utmSource: (r) => r.utmSource ?? null,
  utmMedium: (r) => r.utmMedium ?? null,
  utmCampaign: (r) => r.utmCampaign ?? null,
  ref: (r) => r.ref ?? null,
  visitorId: (r) => r.visitorId,
  country: (r) => r.country,
  browser: (r) => r.browser,
  os: (r) => r.os,
  deviceType: (r) => r.deviceType,
  screenWidth: (r) => r.screenWidth,
  props: (r) => (r.props ? JSON.stringify(r.props) : null),
};

console.log(`Adding ${rows.length} demo events (${days} days) to ${website.name}, development environment…`);
for (let i = 0; i < rows.length; i += 2000) {
  const chunk = rows.slice(i, i + 2000);
  const arrays = COLUMNS.map((c) => chunk.map(columnOf[c]));
  await sql.query(
    `INSERT INTO event ("websiteId", environment, hostname, ${COLUMNS.map((c) => `"${c}"`).join(", ")})
     SELECT $1, 'development', $2, * FROM unnest(${COLUMNS.map((_, j) => `$${j + 3}::${TYPES[j]}[]`).join(", ")})`,
    [website.id, website.domain, ...arrays]
  );
}
console.log(`✔ Added. Remove them any time with --remove.`);
await rebuild(start);
console.log(`Open the website's reports and switch to Development.`);
