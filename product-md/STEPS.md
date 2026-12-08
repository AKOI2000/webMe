# Build Steps Checklist

Every step of the build, in order. A box is checked only when the step is finished **and verified**.
Details and reasoning for each step live in [PROGRESS.md](./PROGRESS.md).

Legend: `[x]` done · `[ ]` to do · 🟡 in progress · ⏸ waiting on Alausa

---

## Phase 0: Foundations
- [x] Read the spec and create PROGRESS.md
- [x] Decide on language: **plain JavaScript** + Zod runtime validation (+ JSDoc where helpful)
- [x] Restructure into an npm-workspaces monorepo (`apps/web`, `packages/schema`)
- [x] Fix `.gitignore` for nested `node_modules` / `.next` and add `.wrangler/`
- [x] Draft the v1 event wire schema (`packages/schema`) with 10 passing tests
- [x] Verify the dashboard still builds and lints from the new location
- [x] Rename git branch `master` → `main`, connect GitHub remote (`AKOI2000/webMe`) and push
- [x] First commit of the restructure
- [x] Create a Neon project; `DATABASE_URL` in root `.env` (gitignored)
- [x] Set up Prisma 7 in `packages/db` with the Neon adapter; connection verified from a script and from Next.js
- [x] Write the "How we count" definitions (`docs/how-we-count.md`)

## Phase 1: Accounts, workspaces & projects
- [x] Choose auth: **Better Auth** with email/password, GitHub and Google
- [x] Email/password sign-up, sign-in and sign-out, tested end-to-end
- [x] GitHub sign-in: separate dev + prod OAuth apps; dev keys in `.env`, tested locally by Alausa
- [ ] ⏸ GitHub prod app: set callback to the real domain once bought; prod keys go in the host's env settings
- [x] Google sign-in: OAuth client set up, tested locally by Alausa
- [ ] ⏸ Google: publish the consent screen + add the prod redirect URI before launch
- [x] DB models + first migration: User, Session, Account, Verification, Workspace, Membership, Website, Environment, SiteKey
- [x] Personal workspace created automatically on sign-up
- [x] Protected `/dashboard` (proxy redirect + server-side session check)
- [x] Reject breached passwords on sign-up (`haveIBeenPwned` plugin), tested
- [x] Auth rate limits stored in Postgres (`rate_limit` table): sign-in 5/min, sign-up 5/5 min per IP, tested
- [x] Add website (`/dashboard/websites/new`): name, domain, timezone → production + development environments, tested end-to-end
- [x] Public site key per environment (`pk_live_` / `pk_test_` + 24 random chars), shown with copy buttons on `/dashboard/websites/[id]`
- [x] Website settings page (`/dashboard/websites/[id]/settings`): name, domain, timezone, extra domains, kept query params, identified mode, retention (read-only), delete (owner only, type domain to confirm), tested end-to-end
- [x] Dashboard UI redesign: app shell, websites table, key ledger, settings panels, light/dark, mobile (Console theme, lucide icons)

## Phase 2: Ingestion
- [x] Scaffold `apps/ingest` Cloudflare Worker (wrangler)
- [x] `POST /e` endpoint: CORS, size limit, validate with `@whoslooking/schema`
- [x] Site key lookup + domain allow-list check (cached)
- [x] Enrichment: country (CF headers), browser/OS/device (UA parse), referrer source
- [x] Cookieless visitor ID (daily salt hash; IP never stored)
- [x] Bot filtering
- [x] Cloudflare Queue → batched insert into Neon
- [x] Clear error responses for debugging
- [ ] Deploy: create queues, set `DATABASE_URL` secret, `wrangler deploy` (needs Cloudflare login)

## Phase 3: Tracking SDK
- [x] `packages/sdk`: tiny script (< 2 KB gzipped target)
- [x] Auto page views + SPA route changes (history API)
- [x] `track(name, props)` custom events
- [x] `sendBeacon`/`fetch keepalive` delivery with batching
- [x] Debug mode (console logging + debug flag)
- [x] Respect Do Not Track / consent option
- [x] Script tag + npm install paths

## Phase 4: Storage & aggregation
- [x] `event` table (not partitioned: 30-day retention keeps it small; revisit at scale)
- [x] Session derivation (30-min inactivity)
- [x] Rollup tables (hourly by site/env/dimension)
- [x] Rollup job + backfill/recompute command
- [x] Consistency tests: rollups == raw counts

## Phase 5: Reports (dashboard)
- [x] Overview: visitors, sessions, page views, bounce rate, avg duration (vs previous period; trend chart)
- [x] Top pages (top/entry/exit), sources (sources/mediums/campaigns), countries, devices/browsers/OS, custom events
- [x] Date range + environment filters (in the URL; website's timezone)
- [x] Real-time activity (visitors in the last 5 min, pages in the last 30)

## Phase 6: Developer tools
- [x] Installation guide: copy-ready snippets (HTML, Next.js) with the site key filled in, on the website page
- [x] Setup status ("Waiting for your first visit", refreshes itself when it arrives)
- [x] Live debug view for incoming events (Debug page: last 24h, debug or all, by environment, every field)
- [x] Event explorer with property breakdowns (Events page)
- [x] Ingestion error log per site ("Turned away" on the Debug page, recorded by the Worker)

## MVP additions (requested after Phase 6)
- [x] Consent banner: `data-consent="banner"`, asks once, remembered, Do Not Track never asked, `showConsent()` to reopen; install-guide switch
- [x] Report freshness: "Updated x min ago, next in y", self-refresh after the cron, "Rebuild now" locally
- [x] Stats API: read-only secret keys per website, `/api/v1` stats/timeseries/breakdown/realtime/event properties, docs page

## Phase 7: Hardening
- [x] 30-day retention job (daily batched delete of raw events past each website's `retentionDays` + 1 day; aggregates kept)
- [x] Rate limiting + abuse protection for ingestion (per IP and per key at the edge, max 5 keys per request; auth endpoints done in Phase 1)
- [x] Usage limits (5 sites, 50k events/month per workspace (was 100k), counted at insert, refused past it) + warnings (80% banner, meter)
- [x] Data deletion (site/workspace): per-environment "Delete collected data" on website settings; account page with account deletion
- [x] Email verification + password reset (email provider, e.g. Resend): soft verification (needed to add websites), forgot/reset password, password-changed notice, usage emails at 80% / 100%
- [x] Load test ingestion; validate infra costs against free limits: `npm run load-test -w @whoslooking/ingest`, results and upgrade triggers in [COSTS.md](./COSTS.md); rollup cron skips when nothing new (database can sleep)

## Phase 8: Operator (admin) dashboard
- [x] Access: `ADMIN_EMAILS` env + confirmed email; 404 for everyone else (proxy + server check)
- [x] Overview: users/workspaces/websites, events this month and today, capacity vs free tiers (page views today vs ~3,300 queue budget, storage vs 1 GB), links to Cloudflare/Neon usage
- [x] Users list: search, joined, confirmed, sign-in methods, workspaces, events this month
- [x] Workspaces: usage vs limit; change the monthly limit (0 pauses ingestion)
- [x] Websites: last event, events in 30 days, turned away in 24 h
- [x] Audit log of operator changes (who, what, before/after, when)
- [x] Admins signing in with email and password land on `/dashboard/admin`; everyone else on `/dashboard`
- [ ] ⏸ Later: suspend/ban accounts, sign in as a user for support, Cloudflare/Neon usage via their APIs

## Phase 9: UI redesign: easier to use, with docs
Goal: someone who has never used analytics can add a site, install the script and read their reports without asking anyone. Everything is explained in the docs, and every dashboard screen links to the page that explains it.
- [x] 9.1 Docs at `/docs` (public): MDX pages, sidebar, phone menu, on-this-page links, previous/next, GSAP motion, a guide per setup (plain HTML, EJS and other templates, React, Next.js, npm). Getting started, installing (script tag, Next.js, npm, SPAs, keys), tracking (custom events, consent, identified mode, ignoring your own visits), reports and how we count, debugging and troubleshooting (every error code), stats API, privacy, plans and limits, data and retention, account
- [x] 9.2 Home page that explains the product: what it does, how setup works in three steps, what's private, the free plan, links to the docs
- [ ] 9.3 Easier first run: a setup checklist (add website, add the script, first visit) on the website pages; plainer wording; a Docs link in the top bar; "Learn more" links from each screen to its doc
- [ ] 9.4 Fixes from the screen audit: website tabs cut off on phones, empty header row in the sign-in preview, sticky save bar
- [ ] 9.5 Reports with real data: seed a demo website, review the charts and lists in light/dark and on phones, polish
