import { test, mock } from "node:test";
import assert from "node:assert/strict";
import { usageEmail, sendUsageEmails, canEmail, CLAIM_DUE_STATEMENT, UNCLAIM_STATEMENT } from "../src/usage-email.js";

const row = (over = {}) => ({ workspaceId: "w1", month: "2026-12-01", events: 85000, limit: 100000, name: "Acme", level: 80, email: "owner@example.com", ownerName: "Ada", ...over });

test("80% email: how much is used and what happens at the limit", () => {
  const m = usageEmail(row(), "https://app.example.com");
  assert.equal(m.to, "owner@example.com");
  assert.equal(m.subject, "Acme has used 85% of its events for December");
  assert.match(m.text, /85,000 of its 100,000 events for December \(85%\)/);
  assert.match(m.text, /aren't recorded until 1 January/);
  assert.match(m.text, /https:\/\/app\.example\.com\/dashboard/);
});

test("100% email: says recording stopped and when it resumes; names are escaped in HTML", () => {
  const m = usageEmail(row({ events: 100000, level: 100, name: "<Acme>" }), "https://app.example.com");
  assert.equal(m.subject, "<Acme> reached its event limit for December");
  assert.match(m.text, /aren't recorded until 1 January/);
  assert.ok(m.html.includes("&lt;Acme&gt;") && !m.html.includes("<Acme>"));
});

test("without a key or console mode, nothing is claimed", async () => {
  const query = mock.fn(async () => []);
  assert.equal(canEmail({}), false);
  assert.equal(await sendUsageEmails(query, {}), 0);
  assert.equal(query.mock.callCount(), 0);
});

test("claimed rows are emailed; a failed send undoes its claim once", async () => {
  const calls = [];
  const query = async (text, params) => {
    calls.push({ text, params });
    return text === CLAIM_DUE_STATEMENT ? [row(), row({ workspaceId: "w2", level: 100, events: 100000, email: "a@example.com" }), row({ workspaceId: "w2", level: 100, events: 100000, email: "b@example.com" })] : [];
  };
  const fetchMock = mock.method(globalThis, "fetch", async (_url, init) => {
    const body = JSON.parse(init.body);
    return body.to[0] === "owner@example.com" ? new Response("{}", { status: 200 }) : new Response("nope", { status: 500 });
  });
  mock.method(console, "error", () => {});
  try {
    const sent = await sendUsageEmails(query, { RESEND_API_KEY: "re_test", EMAIL_FROM: "x <x@example.com>", APP_URL: "https://app.example.com" });
    assert.equal(sent, 1);
    assert.equal(fetchMock.mock.callCount(), 3);
    const undo = calls.filter((c) => c.text === UNCLAIM_STATEMENT);
    assert.deepEqual(undo.map((c) => c.params), [["w2", "2026-12-01", 80, 100]]);
  } finally {
    mock.restoreAll();
  }
});

test("the claim only moves upwards and covers this UTC month", () => {
  assert.match(CLAIM_DUE_STATEMENT, /"notifiedLevel" < d\.level/);
  assert.match(CLAIM_DUE_STATEMENT, /date_trunc\('month', now\(\) AT TIME ZONE 'UTC'\)/);
});
