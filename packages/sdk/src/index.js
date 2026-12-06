// npm entry. One tracker per page:
//
//   import { init, track } from "@whoslooking/sdk";
//   init({ key: "pk_live_…", endpoint: "https://<ingest>/e" });
//   track("signup", { plan: "pro" });
//
// Consent: init({ ..., consent: "banner" }) shows the built-in banner (loaded
// on demand) and sends nothing until the visitor allows it; consentBanner: {}
// sets its text and look. consent: "required" waits for your own consent(true).
//
// Safe to import during server rendering: everything is a no-op without a window.

import { createTracker } from "./core.js";

let tracker;

/**
 * @param {import("./core.js").TrackerOptions & {
 *   consent?: "banner" | "required",
 *   consentBanner?: import("./consent-banner.js").BannerOptions,
 * }} options
 */
export function init(options) {
  if (typeof window === "undefined") return;
  if (tracker) {
    console.warn("[whosLooking] init() was already called; ignoring the second call.");
    return tracker;
  }
  const banner = options.consent === "banner";
  tracker = createTracker({ ...options, requireConsent: options.requireConsent || banner || options.consent === "required" }, window);
  if (banner) {
    // Loaded only when used, so sites without the banner don't ship it.
    tracker.showConsent = () => import("./consent-banner.js").then((m) => m.showConsentBanner(tracker, options.consentBanner, window));
    if (tracker.blocked() === "waiting for consent") tracker.showConsent();
  }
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
/** With consent: "banner": show the banner again (e.g. from a "Privacy settings" link). */
export const showConsent = call("showConsent");
/** Send queued events now. */
export const flush = call("flush");

export { createTracker };
