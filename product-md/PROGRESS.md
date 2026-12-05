# Progress Log & Suggestions

Running log for the Developer-first Website Analytics Platform.
Spec: [website-analytics-platform.md](./website-analytics-platform.md)

Each entry records **what was done**, **what was decided**, and **suggestions for the next step**.
Newest entries go at the top of the log section.

---

## Current status

| Area | Status |
|---|---|
| Product spec | ✅ Written (v1 scope defined) |
| Repo scaffold | ✅ Create Next App (Next.js 16.5, React 19.3, JS, React Compiler, `cacheComponents` on) |
| Language | ✅ Plain JavaScript + Zod runtime validation |
| Repo layout | ✅ npm workspaces monorepo (`apps/web`, `packages/schema`) |
| Architecture decisions | 🟡 Mostly accepted; visitor/session definitions still to be written up |
| Event schema | 🟡 Draft v1 in `packages/schema` (10 tests passing) |
| Ingestion endpoint (Worker) | ⬜ Not started |
| Tracking SDK | ⬜ Not started |
| Database / Prisma | ⬜ Not started |
| Auth & workspaces | ⬜ Not started |
| Dashboard | ⬜ Not started |

---

## Roadmap (follows spec §10 build priority)

- **Phase 0: Foundations.** Lock open decisions, set up repo layout, TypeScript, DB, shared event schema.
- **Phase 1: Project creation.** Auth, workspaces, websites, environments, and per-environment site keys.
- **Phase 2: Ingestion.** Cloudflare Worker endpoint: validate, enrich (geo/UA), write events.
- **Phase 3: SDK.** Tiny script: auto page views, SPA route changes, `track()` custom events, debug mode.
- **Phase 4: Storage & aggregation.** Raw events table plus rollup tables for dashboard queries.
- **Phase 5: Reports.** Overview, pages, sources, geo, devices, date and environment filters, real-time.
- **Phase 6: Developer tools.** Event explorer, live debug view, setup status, ingestion errors.
- **Phase 7: Hardening.** Retention jobs, rate limits and abuse protection, usage limits, number-consistency tests.

Rule from the spec: **don't expand the dashboard until the pipeline is correct.**

---

## Log

The step-by-step checklist lives in [STEPS.md](./STEPS.md).

### 2026-12-05: Phase 0 started (JS decision, monorepo, event schema)

**Decisions**
- **Plain JavaScript, not TypeScript** (Alausa's preference). The trade-off is acceptable. The checks that matter most here are *runtime* ones, because events come from untrusted browsers. TypeScript can't validate those, but Zod can, and Zod works the same in JS.
  - TypeScript's extra benefits would have been typed Prisma queries, safer renames across packages and better autocomplete for Cloudflare Worker APIs.
  - Mitigation: add JSDoc types on shared functions. We can turn on `checkJs` later for editor type-checking without converting any files.
- Accepted the monorepo, queue-based ingestion and cookieless defaults from the kickoff entry.

**Done**
- Moved the Next.js app into `apps/web` (code unchanged). The root `package.json` now defines the workspaces, and `npm run dev/build/lint/test` work from the root.
- Fixed `.gitignore` so nested `node_modules` and `.next` folders are ignored, and added `.wrangler/`.
- Created `packages/schema` (`@repo/schema`), which holds the draft v1 event wire format:
  - `pageview` and `custom` event types, sent singly or in batches (max 50).
  - Limits: URL ≤ 2048 chars; custom event names ≤ 64 chars from a safe character set, with `pageview` reserved; props are flat (string, number or boolean only), ≤ 30 keys, values ≤ 500 chars.
  - `parseIncoming(payload)` returns `{ ok, events }` or `{ ok: false, errors }`, so the Worker can send developers clear error messages.
  - The client **cannot** send IP, geo or device fields. The server derives those. `visitor_id` is accepted only when a site opts into identified mode.
- Tests: 10/10 pass (`npm test`). `npm run build` and `npm run lint` pass for `apps/web`, and the web app resolves `@repo/schema`.

**Suggestions**
- Rename the branch `master` → `main` and commit this restructure as a clean checkpoint before we add the database.
- Next is the database. Please create a free **Neon** project and put the connection string in `apps/web/.env` or a root `.env` as `DATABASE_URL=...`. Don't paste it in chat. `.env*` is already gitignored.
- Use `pk_live_…` / `pk_test_…` site keys for production and development, so the environment is visible in the key itself.
- Look at the event schema limits now. They're easy to change before any SDK ships and painful to change after.

**Next step**
- Set up Prisma in `packages/db` and connect it to Neon, then write the "How we count" definitions.

### 2026-12-05: Kickoff & review

**Done**
- Read the product spec and inspected the repo (fresh Next.js 16.5 app, plain JavaScript, no DB or deps yet).
- Created this progress file.

**Observations**
- Next.js 16.5 has breaking changes compared with older versions (`cacheComponents`, `partialPrefetching`). Read the bundled docs in `node_modules/next/dist/docs/` before writing app code (see AGENTS.md).
- Current git branch is `master`, but the main branch is listed as `main`. Worth aligning these before the first push.

**Suggestions / proposed decisions (please confirm or push back)**

1. **Switch to TypeScript.** An analytics product depends on a strict event schema shared by the SDK, the ingestion Worker and the dashboard. With TypeScript and Zod, that schema can be defined once and enforced everywhere.
2. **Monorepo layout** (npm workspaces or pnpm):
   ```
   apps/web        → Next.js dashboard + auth + settings
   apps/ingest     → Cloudflare Worker (ingestion only)
   packages/sdk    → browser tracking script
   packages/schema → shared Zod event schema + types
   packages/db     → Prisma schema + client
   ```
   This matches the spec's call to keep ingestion separate from the dashboard.
3. **Ingestion path:** SDK → Worker (validate, enrich, drop the IP) → **Cloudflare Queue** → batched insert into Neon. The queue absorbs traffic spikes and DB hiccups so events aren't lost.
   - In the Worker, use the Neon serverless driver or Prisma with `@prisma/adapter-neon`. Raw batched SQL is likely leaner for the hot path. The dashboard can use Prisma normally.
4. **Anonymous visitor definition (cookieless by default):**
   `visitor_id = hash(daily_rotating_salt + site_id + ip + user_agent)`
   The IP is used only in memory and never stored. The salt rotates every 24h, so visitors can't be tracked across days or sites. Opt-in mode: SDK-provided ID or a first-party cookie, with consent.
5. **Session definition:** a session ends after 30 minutes of inactivity or at midnight UTC. **Bounce** = a session with exactly 1 page view and no custom events. Document these on a public "How we count" page, which builds the trust the spec asks for.
6. **Storage:** an append-only `events` table (partitioned by month for cheap 30-day retention drops) plus rollup tables (`hourly_stats` by site, environment and dimension). Dashboards read rollups and use raw events only for the explorer and real-time view.
7. **Postgres is fine for V1.** 5 sites × 100k events a month is small. Keep the schema portable so it could move to ClickHouse later if hosted volume grows.

**Next step**
- Confirm or adjust the decisions above. Then start Phase 0: convert to TypeScript, restructure into the monorepo, and draft the event schema.
