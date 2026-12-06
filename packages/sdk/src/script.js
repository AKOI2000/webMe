// Script-tag entry, served by the ingestion Worker at /t.js:
//
//   <script defer src="https://<ingest>/t.js" data-key="pk_live_…"></script>
//
// Optional attributes: data-debug, data-auto="false", data-dnt="false",
// data-api="<endpoint>" (defaults to /e next to the script), and consent:
//   data-consent="required"   send nothing until your code calls whosLooking.consent(true)
//   data-consent="banner"     show the built-in banner (loaded from /consent.js, only then)
//     data-consent-title, -text, -accept, -decline, -policy (URL), -position
//     (bottom-right | bottom-left | bottom), -accent (CSS colour), -accent-text, -theme (auto | light | dark)
// Calls made before the script loads can be queued in window.whosLooking.q
// as [method, args] pairs; they run once it's ready.

import { createTracker } from "./core.js";

// currentScript is set while a classic script runs, including ones added later
// (next/script); the selector is a fallback.
const script = document.currentScript || document.querySelector("script[data-key][src*=\"/t.js\"]");
const pending = window.whosLooking;

if (script && !(pending && pending.flush)) {
  const data = script.dataset;
  const flag = (value) => value !== undefined && value !== "false";
  const tracker = createTracker({
    key: data.key,
    endpoint: data.api || new URL("/e", script.src).href,
    debug: flag(data.debug),
    auto: data.auto !== "false",
    respectDnt: data.dnt !== "false",
    requireConsent: flag(data.consent), // "required" or "banner"
  });

  if (data.consent === "banner") {
    // Ask (again), e.g. from a "Privacy settings" link. The banner bundle
    // replaces this on load, so it's fetched once.
    tracker.showConsent = () => {
      document.head.appendChild(document.createElement("script")).src = new URL("/consent.js", script.src);
    };
    // Ask once: only when nothing else (Do Not Track, opt-out) already stops tracking.
    if (tracker.blocked() === "waiting for consent") tracker.showConsent();
  }

  window.whosLooking = tracker;
  for (const [method, args] of (pending && pending.q) || []) {
    if (tracker[method]) tracker[method](...args);
  }
}
