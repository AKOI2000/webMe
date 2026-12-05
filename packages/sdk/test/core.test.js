import { test } from "node:test";
import assert from "node:assert/strict";
import { parseIncoming } from "@whoslooking/schema";
import { createTracker } from "../src/core.js";

const KEY = "pk_test_AbCdEfGhIjKlMnOpQrStUvWx";
const ENDPOINT = "https://ingest.example.com/e";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** A minimal fake browser window that records requests and warnings. */
function fakeWindow({ href = "https://example.com/pricing?plan=pro#faq", referrer = "https://www.google.com/", navigator = {}, storage = {} } = {}) {
  const listeners = {};
  const docListeners = {};
  const sent = [];
  const warnings = [];
  const win = {
    location: { href },
    document: {
      title: "Pricing",
      referrer,
      visibilityState: "visible",
      addEventListener: (type, fn) => (docListeners[type] = fn),
    },
    navigator: { ...navigator },
    screen: { width: 390 },
    history: {
      pushState(_s, _t, url) {
        win.location.href = new URL(url, win.location.href).href;
      },
      replaceState(_s, _t, url) {
        win.location.href = new URL(url, win.location.href).href;
      },
    },
    localStorage: { getItem: (k) => storage[k] ?? null },
    console: { log() {}, warn: (...a) => warnings.push(a.join(" ")) },
    addEventListener: (type, fn) => (listeners[type] = fn),
    fetch: async (url, init) => {
      sent.push({ via: "fetch", url, init, body: JSON.parse(init.body) });
      return { status: 202, json: async () => ({ accepted: 1 }) };
    },
  };
  return { win, sent, warnings, fire: (type) => listeners[type]?.(), fireDoc: (type) => docListeners[type]?.() };
}

const events = (sent) => sent.flatMap((s) => s.body.events);

test("first page view: clean URL, referrer, title, width; valid for the endpoint", () => {
  const { win, sent } = fakeWindow();
  const t = createTracker({ key: KEY, endpoint: ENDPOINT }, win);
  t.flush();
  assert.equal(sent.length, 1);
  assert.equal(sent[0].url, ENDPOINT);
  assert.equal(sent[0].init.keepalive, true);
  assert.equal(sent[0].init.credentials, "omit");
  assert.equal(sent[0].init.headers, undefined, "no custom headers, so no CORS preflight");
  const [e] = events(sent);
  assert.equal(e.type, "pageview");
  assert.equal(e.url, "https://example.com/pricing?plan=pro", "hash removed");
  assert.equal(e.referrer, "https://www.google.com/");
  assert.equal(e.title, "Pricing");
  assert.equal(e.screen_width, 390);
  assert.equal(e.debug, undefined);
  assert.equal(parseIncoming(sent[0].body).ok, true);
});

test("SPA route changes send page views; same URL and hash changes don't", async () => {
  const { win, sent } = fakeWindow();
  const t = createTracker({ key: KEY, endpoint: ENDPOINT }, win);
  win.history.pushState({}, "", "/docs");
  await sleep(150);
  win.history.replaceState({}, "", "/docs#install"); // same page
  await sleep(150);
  win.history.pushState({}, "", "/docs/api");
  await sleep(150);
  t.flush();
  const views = events(sent).map((e) => e.url);
  assert.deepEqual(views, ["https://example.com/pricing?plan=pro", "https://example.com/docs", "https://example.com/docs/api"]);
  assert.equal(events(sent)[1].referrer, undefined, "only the first page view carries the referrer");
});

test("custom events: props cleaned, bad names refused", () => {
  const { win, sent, warnings } = fakeWindow();
  const t = createTracker({ key: KEY, endpoint: ENDPOINT, auto: false }, win);
  t.track("signup", { plan: "pro", seats: 3, trial: true, nested: { x: 1 }, nan: NaN, long: "x".repeat(600) });
  t.track("pageview");
  t.track("bad<name>");
  t.track("ok", "not an object");
  t.flush();
  const [e] = events(sent);
  assert.equal(events(sent).length, 1);
  assert.equal(e.name, "signup");
  assert.deepEqual(Object.keys(e.props), ["plan", "seats", "trial", "long"]);
  assert.equal(e.props.long.length, 500);
  assert.equal(parseIncoming(sent[0].body).ok, true);
  assert.equal(warnings.length, 5); // nested, nan, pageview, bad<name>, props
});

test("batches: 50 per request, and the body stays under the size limit", () => {
  const { win, sent } = fakeWindow();
  const t = createTracker({ key: KEY, endpoint: ENDPOINT, auto: false }, win);
  for (let i = 0; i < 120; i++) t.track("click", { i });
  t.flush();
  assert.deepEqual(sent.map((s) => s.body.events.length), [50, 50, 20]);

  const big = fakeWindow();
  const t2 = createTracker({ key: KEY, endpoint: ENDPOINT, auto: false }, big.win);
  const props = Object.fromEntries(Array.from({ length: 30 }, (_, i) => [`k${i}`, "v".repeat(500)]));
  for (let i = 0; i < 10; i++) t2.track("big", props);
  t2.flush();
  assert.ok(big.sent.length > 1);
  for (const s of big.sent) assert.ok(s.init.body.length <= 60000);
  assert.equal(events(big.sent).length, 10, "nothing lost");
});

test("page hidden: delivered with sendBeacon", () => {
  const beacons = [];
  const { win, sent, fireDoc, fire } = fakeWindow({ navigator: { sendBeacon: (url, body) => (beacons.push(JSON.parse(body)), true) } });
  createTracker({ key: KEY, endpoint: ENDPOINT }, win);
  win.document.visibilityState = "hidden";
  fireDoc("visibilitychange");
  assert.equal(beacons.length, 1);
  assert.equal(sent.length, 0);
  fire("pagehide");
  assert.equal(beacons.length, 1, "nothing left to send");
});

test("Do Not Track, Global Privacy Control and the opt-out flag send nothing", () => {
  for (const options of [{ navigator: { doNotTrack: "1" } }, { navigator: { globalPrivacyControl: true } }, { storage: { whoslooking_ignore: "true" } }]) {
    const { win, sent } = fakeWindow(options);
    const t = createTracker({ key: KEY, endpoint: ENDPOINT }, win);
    t.track("signup");
    t.flush();
    assert.equal(sent.length, 0);
  }
  const { win, sent } = fakeWindow({ navigator: { doNotTrack: "1" } });
  createTracker({ key: KEY, endpoint: ENDPOINT, respectDnt: false }, win).flush();
  assert.equal(sent.length, 1, "respectDnt: false sends anyway");
});

test("consent mode: nothing until consent(true), then the current page view", () => {
  const { win, sent } = fakeWindow();
  const t = createTracker({ key: KEY, endpoint: ENDPOINT, requireConsent: true }, win);
  t.track("early");
  t.flush();
  assert.equal(sent.length, 0);
  t.consent(true);
  t.flush();
  assert.deepEqual(events(sent).map((e) => e.type), ["pageview"]);
});

test("debug flag, identify, and a bad key", () => {
  const { win, sent, warnings } = fakeWindow();
  const t = createTracker({ key: KEY, endpoint: ENDPOINT, debug: true, auto: false }, win);
  t.identify("user_42");
  t.track("a");
  t.identify(null);
  t.track("b");
  t.flush();
  const [a, b] = events(sent);
  assert.equal(a.debug, true);
  assert.equal(a.visitor_id, "user_42");
  assert.equal(b.visitor_id, undefined);

  const off = createTracker({ key: "nope", endpoint: ENDPOINT }, win);
  off.track("x");
  off.flush();
  assert.equal(sent.length, 1);
  assert.match(warnings.join("\n"), /malformed site key/);
});
