import { test } from "node:test";
import assert from "node:assert/strict";
import { parseIncoming, LIMITS } from "../src/index.js";

const pageview = {
  type: "pageview",
  site_key: "pk_test_AbCdEfGhIjKlMnOpQrStUvWx",
  url: "https://example.com/pricing",
  referrer: "https://google.com/",
  screen_width: 1440,
};

test("accepts a single pageview", () => {
  const r = parseIncoming(pageview);
  assert.equal(r.ok, true);
  assert.equal(r.events.length, 1);
});

test("accepts a custom event with props", () => {
  const r = parseIncoming({
    ...pageview,
    type: "custom",
    name: "signup_clicked",
    props: { plan: "free", seats: 3, trial: true },
  });
  assert.equal(r.ok, true);
});

test("accepts a batch", () => {
  const r = parseIncoming({ v: 1, events: [pageview, pageview] });
  assert.equal(r.ok, true);
  assert.equal(r.events.length, 2);
});

test("rejects non-http urls", () => {
  const r = parseIncoming({ ...pageview, url: "javascript:alert(1)" });
  assert.equal(r.ok, false);
  assert.equal(r.errors[0].path, "url");
});

test("rejects unknown event type", () => {
  assert.equal(parseIncoming({ ...pageview, type: "click" }).ok, false);
});

test("rejects reserved custom event name", () => {
  const r = parseIncoming({ ...pageview, type: "custom", name: "pageview" });
  assert.equal(r.ok, false);
});

test("rejects nested prop values", () => {
  const r = parseIncoming({
    ...pageview,
    type: "custom",
    name: "x",
    props: { user: { email: "a@b.c" } },
  });
  assert.equal(r.ok, false);
});

test("rejects too many props", () => {
  const props = Object.fromEntries(
    Array.from({ length: LIMITS.maxPropKeys + 1 }, (_, i) => [`k${i}`, i])
  );
  const r = parseIncoming({ ...pageview, type: "custom", name: "x", props });
  assert.equal(r.ok, false);
});

test("rejects oversized batch", () => {
  const events = Array.from({ length: LIMITS.maxBatchSize + 1 }, () => pageview);
  assert.equal(parseIncoming({ events }).ok, false);
});

test("rejects garbage", () => {
  for (const bad of [null, "hi", 42, [], {}]) {
    assert.equal(parseIncoming(bad).ok, false);
  }
});
