# Reminders: what's left before (and during) launch

A checklist to work through in order. Tick items as they're done.
Secrets (API keys, passwords, connection strings) go in `.env` locally, or in the
host's / Cloudflare's secret settings when deployed. Never in code, commits or chat.

Related: [STEPS.md](./STEPS.md) (build checklist), [PROGRESS.md](./PROGRESS.md) (log).

---

## 1. Right now (local housekeeping)

- [ ] **Fix `INGEST_URL` in `.env`.** It points at `http://localhost:3000`; locally the Worker runs on `http://localhost:8787`. The install snippets use this value.
- [ ] **Restart `npm run dev`** after any schema change (otherwise the dashboard keeps an old Prisma client and errors like "Cannot read properties of undefined (reading 'findUnique')" appear).
- [ ] **Add `ADMIN_EMAILS=<your email>` to `.env`** and restart `npm run dev`; then **Admin** appears in the account menu (the account must be confirmed).
- [ ] **Confirm your own account's email.** Email/password accounts made before Phase 7.5 aren't confirmed, so they can't add new websites. Sign in, click **Resend email** in the banner, and copy the link from the terminal running the dashboard (no Resend key locally means emails are printed there).
- [ ] `.env.example` has a local change (`INGEST_URL` commented out) that has never been committed. Decide whether to keep it or discard it.

## 2. Code work left before deploying

- [x] **Phase 7.6: load test + cost check.** Done: see [COSTS.md](./COSTS.md). Send realistic traffic through the local Worker, check no events are dropped (compare sent vs. stored counts), and measure:
  - Queue operations per event (Cloudflare free: 10,000 operations/day; each message is roughly write + read + delete).
  - Database growth per event (Neon free: 1 GB per project).
  - Compute time (Neon free: 100 CU-hours/month).
  - Then write up what free covers and when to upgrade.
- [x] **Let Neon sleep.** Done: the cron skips when no events arrived (flag in Workers KV, safety rebuild every 6 h). The rollup cron runs every 10 minutes, which keeps the database awake all month (~180 CU-hours, more than the free 100). Skip the rollup when no new events arrived, or run it less often.
- [ ] **Phase 7 "how to test it yourself" walkthrough** (retention, rate limits, usage limits, deletion, email).

## 3. Decisions to make

- [ ] **Buy the domain.** Everything below needs it.
- [ ] **Pick subdomains.** Suggested:
  - `app.yourdomain.com`: the dashboard
  - `t.yourdomain.com` (or `i.`): the ingestion Worker (serves `/t.js`, `/consent.js`, receives `/e`)
  - `mail.yourdomain.com`: sending domain for Resend (keeps email reputation separate from the main domain)
- [ ] **Pick where the dashboard runs.** Options: Vercel (the Hobby plan is for non-commercial use; check current terms and pricing) or Cloudflare (via OpenNext). The Worker is already on Cloudflare either way.

## 4. Resend (email): needs the domain

Until this is done, password reset, email confirmation and usage warnings can't reach real people.

1. [ ] Create a Resend account at https://resend.com.
2. [ ] **Domains → Add domain** → enter the sending domain (e.g. `mail.yourdomain.com`).
3. [ ] Resend shows DNS records (SPF and DKIM as TXT records, plus an MX record for bounces). Add each one in your DNS provider (Cloudflare DNS if the domain is there) exactly as shown.
4. [ ] Optional but recommended: add a DMARC record (`_dmarc` TXT, e.g. `v=DMARC1; p=none;`) so inboxes trust the mail more.
5. [ ] Click **Verify** in Resend and wait until the domain shows as verified (minutes to a few hours).
6. [ ] **API Keys → Create API key**, with sending access only, restricted to that domain. Copy it once; it isn't shown again.
7. [ ] Put the key in **two places** (never in code or chat):
   - Dashboard host env: `RESEND_API_KEY`, and `EMAIL_FROM="whosLooking <hello@mail.yourdomain.com>"`
   - Worker (usage emails): `npx wrangler secret put RESEND_API_KEY` (run in `apps/ingest`), plus `EMAIL_FROM` and `APP_URL` (see §5).
8. [ ] Optional: add the same two lines to your local `.env` to send real emails locally too. `onboarding@resend.dev` only delivers to your own Resend address.
9. [ ] Test: use **Forgot password?** on the live site and check the email arrives (and not in spam).

## 5. Deploying, step by step

### a. Database (Neon)
1. [ ] Decide: keep the current Neon project for production, or create a separate production project/branch so test data stays out.
2. [ ] Apply migrations to the production database: `npx prisma migrate deploy` (in `packages/db`, with that database's URL).
3. [ ] Keep the pooled connection string (host contains `-pooler`) for `DATABASE_URL`.

### b. Ingestion Worker (Cloudflare)
1. [ ] `npx wrangler login` (in `apps/ingest`).
2. [ ] Create the queues: `npx wrangler queues create whoslooking-events` and `npx wrangler queues create whoslooking-events-dlq`.
3. [ ] Secrets: `npx wrangler secret put DATABASE_URL`, then `RESEND_API_KEY` (§4).
4. [ ] KV namespace for the rollup flag (`STATE` in `wrangler.jsonc`): `wrangler deploy` creates it on first deploy. If it doesn't, run `npx wrangler kv namespace create STATE` and put the printed id in `wrangler.jsonc`.
5. [ ] Vars: `EMAIL_FROM` and `APP_URL` (e.g. `https://app.yourdomain.com`). Set them as secrets too, or add a `vars` block in `wrangler.jsonc` (they aren't secret).
6. [ ] `npm run deploy` (in `apps/ingest`).
7. [ ] Attach the custom domain (`t.yourdomain.com`) to the Worker in the Cloudflare dashboard (Workers → your Worker → Domains & Routes).
8. [ ] Check: `https://t.yourdomain.com/t.js` returns the script, and both crons appear under the Worker's triggers (every 10 min, and daily at 00:15 UTC).

### c. Dashboard
Set these env vars on the host (production values, not the local ones):

- [ ] `DATABASE_URL` (and `DIRECT_URL` if used for migrations)
- [ ] `BETTER_AUTH_SECRET`: generate a **new** one for production: `node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"`
- [ ] `BETTER_AUTH_URL=https://app.yourdomain.com` (email links and OAuth callbacks are built from it)
- [ ] `INGEST_URL=https://t.yourdomain.com`
- [ ] `RESEND_API_KEY`, `EMAIL_FROM` (§4)
- [ ] `GITHUB_CLIENT_ID` / `GITHUB_CLIENT_SECRET`, `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` (production apps, §d)
- [ ] `ADMIN_EMAILS`: your email, so you can open the admin dashboard (`/dashboard/admin`, also in the account menu). The account must be confirmed.
- [ ] **Do not set** `ALLOW_MANUAL_REBUILD` or `EMAIL_TO_CONSOLE` in production (local testing only).

Then deploy and attach `app.yourdomain.com`.

### d. Sign-in providers (production)
- [ ] **GitHub:** create a production OAuth app (or edit the existing one) with callback `https://app.yourdomain.com/api/auth/callback/github`.
- [ ] **Google:** add the redirect URI `https://app.yourdomain.com/api/auth/callback/google`, add the domain to the consent screen, and **publish** the consent screen (otherwise only test users can sign in).

### e. Smoke test after deploying
- [ ] Sign up with email → confirmation email arrives → link confirms → banner disappears.
- [ ] Sign in with GitHub and Google.
- [ ] Add a website, install the snippet on a real page, see the visit in **Right now** and on the Debug page within seconds.
- [ ] After ~10 minutes, Reports show the visit (rollup cron working).
- [ ] Forgot password → email → reset → old sessions signed out.
- [ ] Stats API: create a key, `curl` `/api/v1/stats` from a terminal.
- [ ] Check the Worker logs (`npx wrangler tail`) for errors.

## 6. Costs to watch after launch

Numbers and upgrade triggers: [COSTS.md](./COSTS.md).


- [ ] **Cloudflare Workers Paid ($5/month)** as soon as real sites send traffic: the free Queues allowance (10,000 operations/day) is the first limit to hit, at roughly 3,000 events a day across all users. Past it, events are lost.
- [ ] **Neon:** watch CU-hours and storage in the Neon console each week for the first month.
- [ ] **Resend:** check the free plan's monthly and daily email limits against sign-ups.
- [ ] Re-check every free-plan limit before relying on it; providers change them (Neon raised free storage to 1 GB in 2026).
