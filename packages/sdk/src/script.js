// Script-tag entry, served by the ingestion Worker at /t.js:
//
//   <script defer src="https://<ingest>/t.js" data-key="pk_live_…"></script>
//
// Optional attributes: data-debug, data-auto="false", data-dnt="false",
// data-consent="required", data-api="<endpoint>" (defaults to /e next to the script).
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
    requireConsent: data.consent === "required",
  });
  window.whosLooking = tracker;
  for (const [method, args] of (pending && pending.q) || []) {
    if (tracker[method]) tracker[method](...args);
  }
}
