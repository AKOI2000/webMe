import { test } from "node:test";
import assert from "node:assert/strict";
import { markPending, claimRollup, SAFETY_HOURS } from "../src/rollup-gate.js";

/** In-memory stand-in for a KV namespace, counting writes. */
function fakeKV() {
  const data = new Map();
  const kv = { writes: 0, get: async (k) => data.get(k) ?? null, put: async (k, v) => { kv.writes++; data.set(k, v); }, delete: async (k) => { kv.writes++; data.delete(k); } };
  return kv;
}
const T = Date.parse("2026-12-07T12:00:00Z");
const MIN = 60_000;

test("no binding: always rebuild", async () => {
  assert.deepEqual(await claimRollup(undefined, T), { run: true, reason: "no STATE binding" });
});

test("first run rebuilds, then idle runs skip until events arrive", async () => {
  const kv = fakeKV();
  assert.equal((await claimRollup(kv, T)).run, true);
  assert.deepEqual(await claimRollup(kv, T + 10 * MIN), { run: false, reason: "no new events" });
  await markPending(kv);
  assert.deepEqual(await claimRollup(kv, T + 20 * MIN), { run: true, reason: "new events" });
  assert.equal((await claimRollup(kv, T + 30 * MIN)).run, false);
});

test("marking twice writes once", async () => {
  const kv = fakeKV();
  await markPending(kv);
  await markPending(kv);
  assert.equal(kv.writes, 1);
});

test(`safety net: rebuilds after ${SAFETY_HOURS} h even without the flag`, async () => {
  const kv = fakeKV();
  await claimRollup(kv, T);
  assert.equal((await claimRollup(kv, T + SAFETY_HOURS * 60 * MIN - MIN)).run, false);
  assert.deepEqual(await claimRollup(kv, T + SAFETY_HOURS * 60 * MIN), { run: true, reason: `safety net (${SAFETY_HOURS} h)` });
});

test("KV failing: rebuild anyway, and marking doesn't throw", async () => {
  const broken = { get: async () => { throw new Error("down"); }, put: async () => { throw new Error("down"); }, delete: async () => {} };
  const quiet = console.error;
  console.error = () => {};
  try {
    assert.equal((await claimRollup(broken, T)).run, true);
    await markPending(broken);
  } finally {
    console.error = quiet;
  }
});

test("a busy day stays far under KV's free 1,000 writes", async () => {
  const kv = fakeKV();
  for (let run = 0; run < 144; run++) {
    for (let batch = 0; batch < 20; batch++) await markPending(kv); // events between every run
    await claimRollup(kv, T + run * 10 * MIN);
  }
  assert.ok(kv.writes <= 144 * 3, `${kv.writes} writes`);
});
