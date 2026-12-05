import { test } from "node:test";
import assert from "node:assert/strict";
import {
  normalizeDomain,
  isValidTimezone,
  parseNewWebsite,
  parseIncoming,
  SITE_KEY_PATTERN,
} from "../src/index.js";

test("normalizeDomain cleans what people paste", () => {
  assert.equal(normalizeDomain("example.com"), "example.com");
  assert.equal(normalizeDomain("  Example.COM  "), "example.com");
  assert.equal(normalizeDomain("https://www.example.com/pricing?x=1#top"), "example.com");
  assert.equal(normalizeDomain("http://blog.example.co.uk:8080/"), "blog.example.co.uk");
  assert.equal(normalizeDomain("example.com."), "example.com");
  assert.equal(normalizeDomain("bücher.de"), "xn--bcher-kva.de");
});

test("normalizeDomain rejects things that aren't a public domain", () => {
  for (const bad of [
    "",
    "   ",
    "localhost",
    "localhost:3000",
    "app.localhost",
    "192.168.1.10",
    "[::1]",
    "intranet",
    "exa mple.com",
    "-bad.com",
    "bad-.com",
    "ftp://example.com",
    "javascript:alert(1)",
    "user:pass@example.com",
    "example.123",
  ]) {
    assert.equal(normalizeDomain(bad), null, `should reject ${JSON.stringify(bad)}`);
  }
});

test("isValidTimezone", () => {
  assert.equal(isValidTimezone("UTC"), true);
  assert.equal(isValidTimezone("Africa/Lagos"), true);
  assert.equal(isValidTimezone("America/New_York"), true);
  assert.equal(isValidTimezone("Mars/Olympus_Mons"), false);
  assert.equal(isValidTimezone(""), false);
});

test("parseNewWebsite returns clean data", () => {
  const r = parseNewWebsite({ name: "  My blog ", domain: "https://www.myblog.dev/", timezone: "Africa/Lagos" });
  assert.deepEqual(r, { ok: true, data: { name: "My blog", domain: "myblog.dev", timezone: "Africa/Lagos" } });
});

test("parseNewWebsite reports one message per field", () => {
  const r = parseNewWebsite({ name: "", domain: "localhost", timezone: "Nope/Nope" });
  assert.equal(r.ok, false);
  assert.deepEqual(Object.keys(r.errors).sort(), ["domain", "name", "timezone"]);
});

test("site key pattern", () => {
  assert.match("pk_live_AbCdEfGhIjKlMnOpQrStUv_-", SITE_KEY_PATTERN);
  assert.match("pk_test_000000000000000000000000", SITE_KEY_PATTERN);
  assert.doesNotMatch("pk_prod_AbCdEfGhIjKlMnOpQrStUvWx", SITE_KEY_PATTERN);
  assert.doesNotMatch("pk_live_short", SITE_KEY_PATTERN);
  assert.doesNotMatch("pk_live_AbCdEfGhIjKlMnOpQrStUvWx!", SITE_KEY_PATTERN);
});

test("events with a malformed site key are rejected", () => {
  const r = parseIncoming({ type: "pageview", site_key: "pk_live_short", url: "https://example.com/" });
  assert.equal(r.ok, false);
});
