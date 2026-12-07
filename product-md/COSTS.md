# Infra costs: what the free plans cover, measured

Phase 7.6. Load-tested on 7 December 2026 against the local Worker (wrangler dev) writing to the real Neon database.
Re-run any time: `npm run load-test -w @whoslooking/ingest -- --key pk_test_…` (see the script header).

---

## What one tracked page view costs

| Resource | Per page view | Notes |
|---|---|---|
| Worker requests | 1 | Plus the script (`/t.js`) at most once an hour per visitor: browsers cache it for 1 hour. |
| Queue operations | **3** | One message per request, each written, read and deleted. Retries add a read each. (Cloudflare counts an operation per 64 KB; our messages are far smaller.) |
| KV (rollup flag) | ~0 | At most 1 read per consumer batch (up to 100 messages); about 3 writes per 10 minutes, whatever the traffic. |
| Database storage | ~210 bytes | Raw event with its indexes, kept 30 days. Rollups add little: ~230 bytes per visitor per day (visits) and ~112 bytes per website-hour (stats). |
| Database compute | depends on *when*, not *how much* | Neon bills the time the database is awake. It sleeps after ~5 idle minutes. |

## Load test results

| Run | Requests | Result |
|---|---|---|
| Burst, 30 at a time | 300 | Found a bug: 2 requests failed with 500 (the daily salt race, below). Every accepted event was stored. |
| Burst, 50 at a time | 500 | 500 accepted, 650 events stored. Nothing dropped or doubled. ~93 requests/s from one machine. |
| Sustained, paced under the per-IP limit | 3,000 over 5.5 min | 2,910 accepted, 90 rate-limited (429, by design), 3,783 events stored. Nothing dropped or doubled. Warm latency p50 12 ms, p95 19 ms. |

- **Bug found and fixed:** when many requests arrived before the day's salt existed (every day at 00:00 UTC under traffic), concurrent inserts raced and the loser crashed with a 500. Now one lookup is shared per Worker instance, and a lost race re-reads the winner's salt. A unit test covers it.
- First requests after a cold start took ~2 s locally, because this machine is far from the database (~230 ms per query). Deployed on Cloudflare the round trips are much shorter.
- The rollup of the last 26 hours took 0.3–0.8 s.

## Free plan limits (checked 6–7 December 2026)

| Service | Free allowance | Source |
|---|---|---|
| Cloudflare Workers | 100,000 requests/day | [Workers pricing](https://developers.cloudflare.com/workers/platform/pricing/) |
| Cloudflare Queues | 10,000 operations/day, 24 h retention | [Queues on the free plan](https://developers.cloudflare.com/changelog/post/2026-02-04-queues-free-plan/), [Queues pricing](https://developers.cloudflare.com/queues/pricing/) |
| Workers KV | 100,000 reads and 1,000 writes/day (re-check) | [Workers pricing](https://developers.cloudflare.com/workers/platform/pricing/) |
| Neon | 100 CU-hours/month per project, 1 GB storage per project, 5 GB transfer | [Neon free plan limits](https://neon.com/faqs/free-plan-limits-and-quotas) |
| Resend | check the current free plan's monthly and daily email caps | [Resend pricing](https://resend.com/pricing) |

Past a Cloudflare free limit, requests fail; nothing is billed. Neon stops writes when storage is full.

## How far free goes

| Limit | Capacity | Binding? |
|---|---|---|
| **Queues: 10,000 ops/day** | ≈ **3,300 page views a day** across all users (~100,000 a month): two workspaces using their full 50,000. | **First to run out.** Past it, events are lost. |
| Workers: 100,000 requests/day | ~30× more than Queues allows | No |
| Neon storage: 1 GB | ~4 million events kept at once ≈ 130,000 a day with 30-day retention | No |
| **Neon compute: 100 CU-hours** | ≈ 400 hours awake a month at the smallest size (0.25 CU) ≈ 13 hours a day | **Second.** See below. |

**Neon compute, after the cron change.** Before 7.6 the rollup ran every 10 minutes no matter what, keeping the database awake around the clock (~180 CU-hours, over the free 100). Now the cron only touches the database when events arrived since its last run (plus once every 6 hours as a safety net), so idle hours cost nothing.
- **While building and testing:** the database sleeps most of the day: a few CU-hours a month.
- **With real sites that get visits all day:** any visit within ~5 minutes of the previous activity keeps it awake. A few live sites with steady traffic mean awake 24/7 ≈ 180 CU-hours, over the free plan whatever the volume.

## When to upgrade

1. **Cloudflare Workers Paid ($5/month)** before opening sign-ups publicly, or once tracked page views pass ~2,500 a day (75% of the free queue). Paid includes far larger Queues allowances; a third-party summary puts it at 1 million operations/month (~330,000 page views) then $0.40 per million. Verify on the pricing page.
2. **Neon paid (Launch, usage-based)** when the Neon console shows compute on pace past ~80 CU-hours in a month. A third-party breakdown puts compute at about $0.11 per CU-hour, so awake 24/7 at 0.25 CU ≈ $20/month. Verify on [Neon pricing](https://neon.com/pricing).
3. Everything else (Workers requests, storage, KV) has plenty of room at these volumes.

**Watch weekly after launch:** Cloudflare dashboard → Queues → operations; Neon console → Usage (compute hours, storage).
