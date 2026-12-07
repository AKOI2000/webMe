import { test } from "node:test";
import assert from "node:assert/strict";
import { isBot, parseUserAgent } from "../src/ua.js";
import { normalizePageUrl, externalReferrerHost, deviceType, countryCode } from "../src/normalize.js";
import { cookielessVisitorId, identifiedVisitorId, newSalt } from "../src/visitor.js";
import { hostAllowed, lookupSite, clearSiteCache } from "../src/sites.js";
import { insertEvents } from "../src/store.js";

const CHROME_WIN =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Safari/537.36";
const EDGE_WIN = `${CHROME_WIN} Edg/141.0.3000.1`;
const SAFARI_IOS =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1";
const FIREFOX_LINUX = "Mozilla/5.0 (X11; Linux x86_64; rv:140.0) Gecko/20100101 Firefox/140.0";
const CHROME_ANDROID =
  "Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Mobile Safari/537.36";

test("bots are detected", () => {
  for (const ua of [
    "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)",
    "curl/8.5.0",
    "python-requests/2.32",
    "Mozilla/5.0 HeadlessChrome/141.0.0.0",
    "",
    "short",
  ]) {
    assert.equal(isBot(ua), true, ua);
  }
  for (const ua of [CHROME_WIN, EDGE_WIN, SAFARI_IOS, FIREFOX_LINUX, CHROME_ANDROID]) {
    assert.equal(isBot(ua), false, ua);
  }
});

test("browser and OS are parsed", () => {
  assert.deepEqual(parseUserAgent(CHROME_WIN), { browser: "Chrome", browserVersion: "141", os: "Windows", osVersion: "10" });
  assert.equal(parseUserAgent(EDGE_WIN).browser, "Edge");
  assert.deepEqual(parseUserAgent(SAFARI_IOS), { browser: "Safari", browserVersion: "18", os: "iOS", osVersion: "18" });
  assert.equal(parseUserAgent(FIREFOX_LINUX).browser, "Firefox");
  assert.equal(parseUserAgent(FIREFOX_LINUX).os, "Linux");
  assert.equal(parseUserAgent(CHROME_ANDROID).os, "Android");
});

test("page URLs are normalised", () => {
  const page = normalizePageUrl(
    "https://WWW.Example.com/pricing/?utm_source=news&utm_medium=email&plan=pro&secret=1&ref=hn#top",
    ["plan"]
  );
  assert.equal(page.hostname, "www.example.com");
  assert.equal(page.path, "/pricing");
  assert.equal(page.query, "plan=pro");
  assert.equal(page.utmSource, "news");
  assert.equal(page.utmMedium, "email");
  assert.equal(page.ref, "hn");
  assert.equal(normalizePageUrl("https://example.com/").path, "/");
  assert.equal(normalizePageUrl("https://example.com/?a=1").query, null);
  assert.equal(normalizePageUrl("https://example.com/?source=x").ref, "x");
});

test("only external referrers count", () => {
  const site = { domain: "example.com", allowedHostnames: ["example.dev"] };
  assert.equal(externalReferrerHost("https://www.google.com/search?q=x", "example.com", site), "google.com");
  assert.equal(externalReferrerHost("https://example.com/a", "example.com", site), null);
  assert.equal(externalReferrerHost("https://blog.example.com/", "example.com", site), null);
  assert.equal(externalReferrerHost("https://example.dev/", "example.com", site), null);
  assert.equal(externalReferrerHost("not a url", "example.com", site), null);
  assert.equal(externalReferrerHost(undefined, "example.com", site), null);
});

test("device type and country", () => {
  assert.equal(deviceType(390), "mobile");
  assert.equal(deviceType(575), "mobile");
  assert.equal(deviceType(576), "tablet");
  assert.equal(deviceType(991), "tablet");
  assert.equal(deviceType(992), "desktop");
  assert.equal(deviceType(undefined), "unknown");
  assert.equal(countryCode("ng"), "NG");
  assert.equal(countryCode("XX"), null);
  assert.equal(countryCode("T1"), null);
  assert.equal(countryCode(undefined), null);
});

test("visitor IDs", async () => {
  const salt = newSalt();
  assert.match(salt, /^[0-9a-f]{64}$/);
  const base = { salt, websiteId: "w1", ip: "1.2.3.4", userAgent: CHROME_WIN };
  const a = await cookielessVisitorId(base);
  assert.match(a, /^[0-9a-f]{32}$/);
  assert.equal(a, await cookielessVisitorId(base), "stable within a day");
  assert.notEqual(a, await cookielessVisitorId({ ...base, salt: newSalt() }), "changes with the salt");
  assert.notEqual(a, await cookielessVisitorId({ ...base, websiteId: "w2" }), "differs per website");

  const id = await identifiedVisitorId({ websiteId: "w1", visitorId: "user_42" });
  assert.match(id, /^i[0-9a-f]{31}$/);
  assert.notEqual(id, await identifiedVisitorId({ websiteId: "w2", visitorId: "user_42" }));
});

test("hostname check", () => {
  const prod = { environment: "production", domain: "example.com", allowedHostnames: ["example-preview.app"] };
  assert.equal(hostAllowed(prod, "example.com"), true);
  assert.equal(hostAllowed(prod, "www.example.com"), true);
  assert.equal(hostAllowed(prod, "shop.example.com."), true);
  assert.equal(hostAllowed(prod, "example-preview.app"), true);
  assert.equal(hostAllowed(prod, "evil.com"), false);
  assert.equal(hostAllowed(prod, "notexample.com"), false);
  assert.equal(hostAllowed(prod, "example.com.evil.com"), false);
  assert.equal(hostAllowed(prod, "localhost"), false);
  assert.equal(hostAllowed({ ...prod, environment: "development" }, "localhost"), true);
});

test("site lookups are cached, misses too", async () => {
  clearSiteCache();
  let calls = 0;
  const query = async (_text, [key]) => {
    calls++;
    return key === "pk_live_known" ? [{ revoked: false, environment: "production", websiteId: "w1", domain: "example.com", allowedHostnames: [], keepQueryParams: [], identifiedMode: false }] : [];
  };
  const t = 1_000_000;
  assert.equal((await lookupSite(query, "pk_live_known", t)).websiteId, "w1");
  await lookupSite(query, "pk_live_known", t + 59_000);
  assert.equal(calls, 1);
  await lookupSite(query, "pk_live_known", t + 61_000);
  assert.equal(calls, 2, "refetched after a minute");
  assert.equal(await lookupSite(query, "pk_live_nope", t), null);
  assert.equal(await lookupSite(query, "pk_live_nope", t + 10_000), null);
  assert.equal(calls, 3, "unknown key cached");
});

test("batched insert: one statement per 1000 rows, then the monthly usage count", async () => {
  const statements = [];
  const query = async (text, params) => statements.push({ text, params });
  const row = { websiteId: "w1", environment: "production", receivedAt: "2026-12-06T10:00:00.000Z", type: "custom", props: { plan: "pro" }, debug: false };
  const rows = [...Array(1001).fill(row), { ...row, websiteId: "w2" }, { ...row, receivedAt: "2027-01-01T00:00:01.000Z" }];
  assert.equal(await insertEvents(query, rows), 1003);
  assert.equal(statements.length, 3);
  const usage = statements[2];
  assert.ok(usage.text.includes("usage_monthly"));
  assert.deepEqual(usage.params, [["w1", "w2", "w1"], ["2026-12-01", "2026-12-01", "2027-01-01"], [1001, 1, 1]], "grouped by website and UTC month");
  assert.equal(statements[0].params.length, 27 * 1000);
  assert.equal(statements[1].params.length, 27 * 3);
  assert.ok(statements[1].text.includes('$26::jsonb'));
  assert.equal(statements[1].params[25], '{"plan":"pro"}');
  assert.equal(statements[1].params[3], null, "missing values become null");
});

test("rate limits: allowed() follows the binding and fails open", async () => {
  const { allowed } = await import("../src/limits.js");
  const counts = new Map();
  const limiter = { limit: async ({ key }) => ({ success: (counts.set(key, (counts.get(key) ?? 0) + 1).get(key)) <= 2 }) };
  assert.equal(await allowed(limiter, "a"), true);
  assert.equal(await allowed(limiter, "a"), true);
  assert.equal(await allowed(limiter, "a"), false, "third in the window");
  assert.equal(await allowed(limiter, "b"), true, "keys are counted apart");
  assert.equal(await allowed(undefined, "a"), true, "no binding: allowed");
  const errors = console.error;
  console.error = () => {};
  assert.equal(await allowed({ limit: async () => { throw new Error("down"); } }, "a"), true, "binding error: allowed");
  console.error = errors;
});

test("monthly limit: checked against usage_monthly, cached a minute, new month starts fresh", async () => {
  const { overMonthlyLimit, clearUsageCache, nextMonthLabel } = await import("../src/limits.js");
  clearUsageCache();
  let events = 99_999;
  const calls = [];
  const query = async (text, params) => (calls.push(params), [{ events }]);
  const site = { workspaceId: "ws1", monthlyEventLimit: 100_000 };
  const t = Date.parse("2026-12-20T12:00:00Z");
  assert.equal(await overMonthlyLimit(query, site, t), false);
  events = 100_000;
  assert.equal(await overMonthlyLimit(query, site, t + 30_000), false, "cached for a minute");
  assert.equal(await overMonthlyLimit(query, site, t + 61_000), true, "limit reached");
  assert.deepEqual(calls.at(-1), ["ws1", "2026-12-01"]);
  events = 0;
  assert.equal(await overMonthlyLimit(query, site, Date.parse("2027-01-01T00:00:05Z")), false, "a new month re-reads at once");
  assert.equal(nextMonthLabel(t), "1 January");
});

test("daily salt: concurrent first requests share one lookup, and a lost insert race reads the winner", async () => {
  const { getDailySalt } = await import("../src/salt.js");
  let calls = 0;
  const raced = async (text) => {
    calls++;
    // The insert+select statement sees nothing (the other isolate's insert wasn't committed yet).
    return text.includes("INSERT") ? [] : [{ salt: "winner" }];
  };
  const day = Date.parse("2031-03-03T10:00:00Z");
  const [a, b] = await Promise.all([getDailySalt(raced, day), getDailySalt(raced, day)]);
  assert.equal(a, "winner");
  assert.equal(b, "winner");
  assert.equal(calls, 2); // one insert attempt + one re-read, shared by both requests
});
