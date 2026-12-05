// npm entry. One tracker per page:
//
//   import { init, track } from "@whoslooking/sdk";
//   init({ key: "pk_live_…", endpoint: "https://<ingest>/e" });
//   track("signup", { plan: "pro" });
//
// Safe to import during server rendering: everything is a no-op without a window.

import { createTracker } from "./core.js";

let tracker;

/** @param {import("./core.js").TrackerOptions} options */
export function init(options) {
  if (typeof window === "undefined") return;
  if (tracker) {
    console.warn("[whosLooking] init() was already called; ignoring the second call.");
    return tracker;
  }
  tracker = createTracker(options, window);
  return tracker;
}

const call = (method) => (...args) => {
  if (tracker) return tracker[method](...args);
  if (typeof window !== "undefined") console.warn(`[whosLooking] ${method}() called before init().`);
};

/** Send a page view now (only needed with `auto: false`). */
export const pageview = call("pageview");
/** Send a custom event: track("signup", { plan: "pro" }). */
export const track = call("track");
/** Identified mode: attach your own visitor ID (hashed before storage). null clears it. */
export const identify = call("identify");
/** With `requireConsent: true`: consent(true) starts sending, consent(false) stops. */
export const consent = call("consent");
/** Send queued events now. */
export const flush = call("flush");

export { createTracker };
