import { test } from "node:test";
import assert from "node:assert/strict";
import { recordRejections, describeErrors, keysInPayload, deleteOldRejections } from "../src/rejections.js";

const KEY = "pk_live_AbCdEfGhIjKlMnOpQrStUvWx";

test("rejections are grouped per website, reason and detail, in one statement", async () => {
  const calls = [];
  const query = async (text, params) => (calls.push({ text, params }), []);
  const now = Date.parse("2026-12-06T10:42:13Z");
  const base = { websiteId: "w1", environment: "production", message: "Not allowed" };
  const written = await recordRejections(
    query,
    [
      { ...base, reason: "domain_not_allowed", detail: "staging.example.com" },
      { ...base, reason: "domain_not_allowed", detail: "staging.example.com" },
      { ...base, reason: "domain_not_allowed", detail: "other.example.com" },
      { ...base, reason: "bot", message: "Ignored" },
    ],
    now
  );
  assert.equal(written, 3);
  assert.equal(calls.length, 1);
  const [hour, lastAt, sites, envs, reasons, details, counts] = calls[0].params;
  assert.equal(hour, "2026-12-06T10:00:00.000Z");
  assert.equal(lastAt, "2026-12-06T10:42:13.000Z");
  assert.deepEqual(sites, ["w1", "w1", "w1"]);
  assert.deepEqual(envs, ["production", "production", "production"]);
  assert.deepEqual(reasons, ["domain_not_allowed", "domain_not_allowed", "bot"]);
  assert.deepEqual(details, ["staging.example.com", "other.example.com", ""]);
  assert.deepEqual(counts, [2, 1, 1]);
  assert.match(calls[0].text, /ON CONFLICT .* DO UPDATE/s);
});

test("nothing to record: no query", async () => {
  let called = false;
  assert.equal(await recordRejections(async () => ((called = true), []), []), 0);
  assert.equal(called, false);
});

test("details are capped and errors described", async () => {
  const calls = [];
  await recordRejections(async (t, p) => (calls.push(p), []), [{ websiteId: "w", environment: "development", reason: "invalid_event", detail: "x".repeat(500), message: "m" }]);
  assert.equal(calls[0][5][0].length, 200);
  assert.equal(describeErrors([{ path: "events.0.url", message: "Invalid URL" }]), "events.0.url: Invalid URL");
  assert.equal(describeErrors([{ path: "", message: "Expected object" }]), "Expected object");
  assert.equal(describeErrors(undefined), "");
});

test("site keys are found in payloads that failed validation", () => {
  assert.deepEqual(keysInPayload({ v: 1, events: [{ site_key: KEY, url: "nope" }, { site_key: KEY }, { site_key: "junk" }] }), [KEY]);
  assert.deepEqual(keysInPayload({ site_key: KEY, type: "bad" }), [KEY]);
  assert.deepEqual(keysInPayload("text"), []);
  assert.deepEqual(keysInPayload(null), []);
});

test("old counts are deleted after 30 days", async () => {
  let params;
  await deleteOldRejections(async (_t, p) => ((params = p), []), Date.parse("2026-12-31T00:00:00Z"));
  assert.equal(params[0], "2026-12-01T00:00:00.000Z");
});
