// The tracker. No cookies, no storage of visitor data: the server derives an
// anonymous daily visitor ID. Kept dependency-free and small (< 2 KB gzipped).
//
// Limits mirror packages/schema/src/event.js. Events are checked here so one bad
// call can't get a whole batch rejected by the ingestion endpoint.

const KEY_RE = /^pk_(live|test)_[\w-]{24}$/;
const NAME_RE = /^[\w .:/-]{1,64}$/;
const MAX_BATCH = 50;
const MAX_BODY = 60000; // bytes; the endpoint accepts 64 KB
const FLUSH_DELAY = 1000;
const ROUTE_DELAY = 100; // let the app update document.title after a route change
// The visitor's answer, kept on their device so they're only asked once.
// A preference, not tracking: it holds "granted" or "denied", nothing else.
export const CONSENT_KEY = "whoslooking_consent";

/**
 * @typedef {{
 *   key: string,              site key: pk_live_… or pk_test_…
 *   endpoint: string,         ingestion URL, e.g. https://ingest.example.com/e
 *   auto?: boolean,           send page views automatically, SPA routes included (default true)
 *   debug?: boolean,          log every event and response; events are flagged debug (default false)
 *   respectDnt?: boolean,     send nothing when Do Not Track / Global Privacy Control is on (default true)
 *   requireConsent?: boolean, send nothing until consent(true); the answer is remembered (default false)
 * }} TrackerOptions
 */

/**
 * @param {TrackerOptions} options
 * @param {Window} win  injectable for tests
 */
export function createTracker(options, win = window) {
  const o = { auto: true, debug: false, respectDnt: true, requireConsent: false, ...options };
  const con = win.console;
  const log = (...args) => o.debug && con.log("[whosLooking]", ...args);
  const warn = (...args) => con.warn("[whosLooking]", ...args);

  const noop = () => {};
  const off = { pageview: noop, track: noop, identify: noop, consent: noop, flush: noop, blocked: () => "off" };
  if (!KEY_RE.test(o.key || "")) {
    warn("Missing or malformed site key (pk_live_… or pk_test_…): copy it from your website's page.");
    return off;
  }
  if (!o.endpoint) {
    warn("Missing endpoint.");
    return off;
  }

  const nav = win.navigator;
  const doc = win.document;
  let queue = [];
  let timer = 0;
  let visitorId;
  // The visitor's stored answer: "granted", "denied" or nothing yet.
  // Blocked storage just means asking again.
  let answer;
  try {
    answer = win.localStorage.getItem(CONSENT_KEY);
  } catch {
    // storage blocked
  }
  let consented = !o.requireConsent || answer === "granted";
  let lastPage;
  let firstPageview = true;

  /**
   * Why nothing is sent right now ("" = sending). Consent is checked last, so
   * "waiting for consent" means the visitor hasn't answered and nothing else
   * (Do Not Track, opt-out) stops tracking: the moment to show a banner.
   */
  function blocked() {
    if (o.respectDnt && (nav.doNotTrack === "1" || win.doNotTrack === "1" || nav.globalPrivacyControl === true)) {
      return "Do Not Track is on";
    }
    try {
      if (win.localStorage.getItem("whoslooking_ignore") === "true") return "excluded by localStorage whoslooking_ignore";
    } catch {
      // storage blocked: not excluded
    }
    if (!consented) return answer ? "consent denied" : "waiting for consent"; // a stored "granted" means consented
    return "";
  }

  function pageUrl() {
    const url = new URL(win.location.href);
    url.hash = "";
    let href = url.href;
    if (href.length > 2048) {
      url.search = "";
      href = url.href.slice(0, 2048);
    }
    return href;
  }

  function event(type) {
    const e = { type, site_key: o.key, url: pageUrl(), timestamp: Date.now() };
    const title = doc.title;
    if (title) e.title = title.slice(0, 300);
    const width = win.screen && win.screen.width;
    if (width > 0) e.screen_width = Math.min(20000, Math.round(width));
    if (visitorId) e.visitor_id = visitorId;
    if (o.debug) e.debug = true;
    return e;
  }

  function enqueue(e) {
    const reason = blocked();
    if (reason) return log("not sent:", reason, e);
    queue.push(e);
    log("queued", e);
    clearTimeout(timer);
    if (queue.length >= MAX_BATCH) flush();
    else timer = setTimeout(flush, FLUSH_DELAY);
  }

  /** Send everything queued. `beacon` when the page is going away. */
  function flush(beacon) {
    clearTimeout(timer);
    while (queue.length) {
      // Take events until the batch is full or the body would be too large.
      const batch = [];
      let body = "";
      while (queue.length && batch.length < MAX_BATCH) {
        const next = JSON.stringify({ v: 1, events: batch.concat(queue[0]) });
        if (batch.length && next.length > MAX_BODY) break;
        batch.push(queue.shift());
        body = next;
      }
      send(body, beacon);
    }
  }

  function send(body, beacon) {
    // A string body goes as text/plain: a "simple" request, so no CORS preflight.
    if (beacon && !o.debug && nav.sendBeacon && nav.sendBeacon(o.endpoint, body)) return;
    try {
      win
        .fetch(o.endpoint, { method: "POST", body, keepalive: true, credentials: "omit" })
        .then((res) => (o.debug ? res.json().then((json) => log(res.status, json)) : 0))
        .catch((error) => log("send failed", error));
    } catch (error) {
      log("send failed", error);
    }
  }

  function pageview() {
    const url = pageUrl();
    if (url === lastPage) return; // same page (replaceState, hash change)
    const reason = blocked();
    if (reason) return log("not sent:", reason, "pageview", url); // not marked seen, so consent can send it later
    lastPage = url;
    const e = event("pageview");
    if (firstPageview) {
      firstPageview = false;
      if (/^https?:/.test(doc.referrer)) e.referrer = doc.referrer.slice(0, 2048);
    }
    enqueue(e);
  }

  function track(name, props) {
    if (typeof name !== "string" || !NAME_RE.test(name) || name.toLowerCase() === "pageview") {
      return warn(`track(): "${name}" isn't a valid event name. Use 1-64 letters, digits, spaces or _ - . : /`);
    }
    const e = event("custom");
    e.name = name;
    if (props != null) {
      if (typeof props !== "object" || Array.isArray(props)) return warn("track(): props must be an object.");
      const clean = {};
      let count = 0;
      for (const [k, v] of Object.entries(props)) {
        const ok = typeof v === "string" || typeof v === "boolean" || (typeof v === "number" && isFinite(v));
        if (!k || k.length > 64 || !ok || count >= 30) {
          warn(`track("${name}"): dropped prop "${k}". Props are up to 30 keys of string, number or boolean.`);
          continue;
        }
        clean[k] = typeof v === "string" ? v.slice(0, 500) : v;
        count++;
      }
      if (count) e.props = clean;
    }
    enqueue(e);
  }

  /** Identified mode only (enable it in the website's settings). null clears it. */
  function identify(id) {
    if (id == null) visitorId = undefined;
    else if (typeof id === "string" && id.length > 0 && id.length <= 128) visitorId = id;
    else warn("identify(): the ID must be a string of 1-128 characters.");
  }

  /** consent(true) starts sending (and sends this page view); consent(false) stops and drops anything queued. Remembered on this device. */
  function consent(granted) {
    consented = granted !== false;
    answer = consented ? "granted" : "denied";
    try {
      win.localStorage.setItem(CONSENT_KEY, answer);
    } catch {
      // storage blocked: the answer lasts for this page only
    }
    // Declining drops anything queued (a pending flush then sends nothing).
    // Granting sends this page view, unless it was already sent.
    if (!consented) queue = [];
    else if (o.auto) pageview();
  }

  // Deliver what's queued when the page is hidden or closed.
  win.addEventListener("pagehide", () => flush(true));
  doc.addEventListener("visibilitychange", () => doc.visibilityState === "hidden" && flush(true));

  if (o.auto) {
    // SPA navigation: wrap history methods and listen for back/forward.
    const onRoute = () => setTimeout(pageview, ROUTE_DELAY);
    const history = win.history;
    for (const method of ["pushState", "replaceState"]) {
      const original = history[method];
      history[method] = function (...args) {
        const result = original.apply(this, args);
        onRoute();
        return result;
      };
    }
    win.addEventListener("popstate", onRoute);
    pageview();
  }

  return { pageview, track, identify, consent, flush, blocked };
}
