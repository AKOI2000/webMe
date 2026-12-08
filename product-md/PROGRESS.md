# Progress Log & Suggestions

Running log for **whosLooking**, the developer-first website analytics platform.
Spec: [website-analytics-platform.md](./website-analytics-platform.md)

Each entry records **what was done**, **what was decided**, and **suggestions for the next step**.
Newest entries go at the top of the log section.
Before deploying, work through [REMINDERS.md](./REMINDERS.md) (Resend domain, deploy steps, costs).

---

## Current status

| Area | Status |
|---|---|
| Product spec | ✅ Written (v1 scope defined) |
| Repo scaffold | ✅ Create Next App (Next.js 16.5, React 19.3, JS, React Compiler, `cacheComponents` on) |
| Language | ✅ Plain JavaScript + Zod runtime validation |
| Repo layout | ✅ npm workspaces monorepo (`apps/web`, `packages/schema`, `packages/db`) |
| Architecture decisions | ✅ Accepted; every metric defined in [`docs/how-we-count.md`](../docs/how-we-count.md) |
| Event schema | ✅ v1 approved (limits accepted by Alausa); 10 tests passing |
| Ingestion endpoint (Worker) | 🟡 Built and tested locally against Neon (9 unit tests, 10 end-to-end cases). Not deployed yet |
| Tracking SDK | ✅ Script tag + npm, 2.0 KB gzipped, tested end-to-end locally (served by the Worker at /t.js); optional consent banner (2.2 KB, /consent.js, loaded only when used) |
| Styling | ✅ SCSS modules + shared `styles/` (globals, breakpoints, `respond`/`lgrespond` mixins) |
| Database / Prisma | ✅ Prisma 7 + Neon connected (`packages/db`); auth + workspace models migrated |
| Auth & workspaces | 🟡 Email/password, GitHub and Google sign-in all tested locally; personal workspace on sign-up. Websites + site keys next |
| Storage & aggregation | ✅ Sessions (`visit_session`) and hourly rollups (`stats_hourly`), rebuilt every 10 min by the Worker cron; backfill command; 9 tests on real Postgres (PGlite) |
| Dashboard | ✅ Reports (overview, trend chart, breakdowns, real-time, filters), setup status, install and settings screens |

---

## Roadmap (follows spec §10 build priority)

- **Phase 0: Foundations ✅.** Lock open decisions, set up repo layout, DB, shared event schema, metric definitions.
- **Phase 1: Project creation ✅.** Auth, workspaces, websites, environments, and per-environment site keys.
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

### 2026-12-08: Phase 9.4: audit fixes, a tighter landing page, Google Sans

- **Website tabs on phones:** under 608px the six tabs (Reports, Events, Debug, Install, API, Settings) sit in two rows of three instead of a strip that scrolled API and Settings off the edge. The current tab is tinted, with a short amber rule.
- **Sign-in preview:** the sample feed gets a header row ("Right now", 4 visitors), like the home page demo. The newest row no longer starts invisible for 300ms, which left an empty first row in screenshots and for anyone looking at that moment.
- **Sticky save bar** (website settings and Add website): now a solid bar with a top rule, padded for the phone's home indicator. Before, it was a button floating on a fade, with fields showing through behind it.
- **Landing page, tighter:**
  - Sections: 144px of padding top and bottom down to 88px (64px on phones); the free-plan band 120 to 88px.
  - Headings: section heads clamp to 30–48px, was 34–60px.
  - Hero: headline 96px at most, was 116px. Lead 18–22px, was 20–26px. Less space between the headline, the text and the panel.
  - Other type: the setup rows' headings, the report figures, the $0 and the footer wordmark are all smaller.
  - Result: at 1440px the page is about 590px shorter, and the whole live panel now fits on the first screen.
- **Font:** Google Sans replaces Open Sans everywhere (`app/layout.js`, `--font-body`). Google Sans goes up to weight 700, so the landing page's 800 headings are now 700, and the headline's letter-spacing is loosened slightly to suit it. Next has no fallback metrics for Google Sans yet, so `adjustFontFallback` is off: text may shift slightly when the font arrives.
- **Tested:** lint and build are clean. Landing 22/22, nav 18/18, first run 18/18. Screenshots checked: landing at 1440 and 390, the sign-in preview, website tabs at 390, and settings. The test users were removed.
- **Next:** 9.5: seed a demo website and polish the reports with real data.

### 2026-12-08: Phase 9.3: easier first run

- **Setup checklist** (`websites/[id]/SetupChecklist.js`): shown on a website's Reports and Install pages until its first visit arrives. It replaces the old "Waiting for your first visit" box.
  1. **Add your website:** done, with the domain and its two keys.
  2. **Add the script to your site:** the current step. On Reports, a **Get the script** button opens Install; on Install, **Pick your setup below** jumps to the code. Each also links "Which setup do I have?" in the docs.
  3. **See your first visit:** a live wait that checks every 5 seconds and refreshes the page when the visit lands, plus a link to Troubleshooting.
  - We can't see the script until it sends something, so step 2 stays current until step 3 completes.
- **Install page tabs:** HTML, EJS, React and Next.js, matching the docs and the home page, each with the website's own key filled in. React (Vite) shows the `index.html` line with `%VITE_WHOSLOOKING_KEY%` and the key line for `.env.production` or `.env.development`, following the Live site / Local development switch. EJS shows the head partial, `app.locals.whosLookingKey = process.env.WHOSLOOKING_KEY;` and the env line. The consent option applies to every tab. Under each tab's code, a link opens its full guide.
- **Docs in the top bar:** a Docs link beside Websites. Leaving the dashboard for the docs goes through the curtain.
- **"Learn more" links** (`DocLink`), each to the doc page that explains the screen:

  | Screen | Link | Doc page |
  | --- | --- | --- |
  | Websites list | Quick start guide | /docs/quick-start |
  | Usage meter | About the free plan and its limits | /docs/limits |
  | Add a website | About live and development keys | /docs/install/keys |
  | Reports | Reading your reports | /docs/reports |
  | Events | Custom events guide | /docs/track/custom-events |
  | Debug | Fixing problems | /docs/debug |
  | Install | Install guides | /docs/install |
  | API | Stats API guide | /docs/api |
  | Settings | Keeping and deleting data | /docs/data |
  | Account | Account guide | /docs/account |

  On website screens the link sits at the end of the domain and timezone line.
- **Plainer wording:** "snippet" became "script" or "code" wherever people see it ("Get the script", "Copy React code", "Add data-debug to the script tag").
- **Tested:** lint and build are clean. First-run checks pass 18/18:
  - signs up, adds a site, and checks the checklist states and step 2 marked current
  - the four tabs and the React and EJS code with live and development keys
  - consent applies to EJS
  - the reports checklist
  - every website screen's guide link and its target page
  - the list, usage and account links
  - dashboard to docs goes through the curtain
  - no sideways scrolling on phones

  Nav checks pass 18/18 and landing checks 22/22. The test users were removed afterwards.
- **Next:** 9.4: website tabs cut off on phones (still visible in the phone screenshots), the empty header row in the sign-in preview, and the sticky save bar.

### 2026-12-08: Shared public nav, curtain across sections, bigger hero

- **Public nav** (`app/_public/PublicNav.js`): one top bar for the home page, the docs and the sign-in pages.
  - **Wide screens:** the wordmark, then Docs, Quick start, Stats API, Privacy and Free plan, then Sign in and one action (Start free on the home page, Open dashboard in the docs). The current section gets a short amber rule. The bar is clear at the top of the page and turns solid with a rule once you scroll.
  - **Under 1024px:** just the wordmark and a round menu button, with no action in the bar. The menu is a full-screen sheet that drops from under the bar: large links rise in one by one, with Sign in and the action at the foot. Escape closes it and returns focus, the page behind can't scroll, and following a link closes it.
  - **Sign-in pages:** a compact version beside the form (wordmark, Docs, and Sign in or Create an account).
- **Curtain everywhere public:** the curtain now handles links itself. Any plain click that moves between the home page, the docs, the sign-in pages or the dashboard covers and lifts, including "back to home". Moves within the docs stay instant, since people make those often. The hero's line reveal and the docs page entrance wait for the curtain to lift, so they're seen.
- **Hero:** the headline now spans the full width at up to 116px, on two lines ("See who's looking." / "Never who they are."), with each sentence as its own line. Under it, the sentence and buttons sit on five columns beside the live panel on seven. On phones it stacks: headline, sentence, buttons, panel.
- **Tested:** lint and build are clean. Nav and curtain checks pass 18/18 (every crossing covers the full screen and lifts; docs to docs has no curtain; the hero plays after the curtain; the phone menu opens, closes with Escape and closes on navigation; no sideways scrolling on /, /docs, /sign-in and /sign-up). Landing checks pass 22/22.

### 2026-12-08: Landing: headline reveal and page transition

- **Headline reveal:** the hero headline is split into lines with GSAP SplitText, each line behind its own mask. The lines rise in turn (1.15s, slightly tilted, settling flat), then the sentence and buttons come out of a soft blur, then the live panel. The split waits for the fonts so the lines are measured right, keeps room under the baseline so descenders aren't cut, and is undone when the reveal ends, leaving the plain headline in the page.
- **Page transition:** a curtain (`app/_transition/Curtain.js`) mounted in the root layout so it survives route changes. A plain click on any internal link on the landing page raises a black curtain with an amber leading edge and the wordmark (0.65s). The route changes underneath, then the curtain lifts off the new page (0.75s). It never runs for modifier-key clicks, new tabs, downloads or reduced motion; there, links navigate as normal. If a route never changes, the curtain lifts after 5s anyway. The back button works as usual.
- **Fixed during testing:** the curtain first stopped a full screen too low, because GSAP read a CSS `translateY(100%)` as a 900px offset and added its own on top. GSAP now owns the transform, and the test checks the curtain actually reaches the top.
- **Tested:** lint and build are clean. Browser checks pass 22/22 on two runs (new: the headline splits into masked lines and is restored; the curtain covers the full screen, then lifts off /docs/quick-start; back returns to /; reduced motion navigates with no curtain).

### 2026-12-08: Landing page redesign (Hallmark), scroll motion, flat surfaces

- **Done:** a full redesign of the home page that keeps every word, link and figure. 11/11 links, 11/11 headings and 9/9 figures were checked against a "before" record.
- **Colour:** the page is always dark and uses four colours only: black, one lighter black, white (at a few strengths for secondary text and rules) and amber. There's no cool blue, no green dot and no drop shadows. The tokens are scoped to the landing page, so the dashboard keeps its light and dark themes. The two small popover shadows in the dashboard (account menu, chart tooltip) are now plain edges.
- **Layout:** each section has its own composition instead of the same heading over a box:
  - The hero fills the first screen: a bigger headline, with the live visits panel on seven columns.
  - The setup tabs sit under a split heading.
  - The example report runs across the full width, with figures parted by rules instead of boxes inside a box.
  - The privacy heading stays put on the left while two ledgers scroll beside it.
  - The custom events and stats API rows each put the text beside its code.
  - The free plan is a band on the lighter black with a large amber $0.
  - The footer is a large wordmark under the links.
- **Motion:**
  - GSAP ScrollTrigger (`_landing/LandingMotion.js`): each block rises in once as it scrolls into view, in batches.
  - As the example report scrolls into view, its line draws, its wash fades in and its bars grow, tied to the scroll position. The four figures count up once.
  - The top bar is clear over the hero and gains a rule once you scroll.
  - Component motion: the selected tab is an amber copy of the strip, clipped to that tab, so the highlight slides between tabs. Tab content settles in with a short fade and blur. The copy icon swaps with a scale, fade and blur.
  - Under reduced motion, or with JavaScript off, everything is simply there.
- **Tested:** lint and build are clean. Browser checks pass 18/18 (8 new: blocks wait hidden, then all reveal; the report lands on its real numbers; the line finishes drawn; the tab highlight follows the selection; the top bar gains its rule; reduced motion and no-JS show every section). The Hallmark sweep went from 1 FAIL / 3 REFLEX to 1 FAIL / 2 REFLEX. The FAIL is the word count on the privacy screen, kept because those are the original words. One REFLEX is waived on the record (the copy button is 36px, sized as app chrome); the other, privacy as a thin section, is answered: it is a rows layout.
- **Next:** 9.3: a Docs link in the dashboard and "Learn more" links from each screen, the setup checklist, and React/EJS tabs on the website's Install page.

### 2026-12-08: Phase 9.2: landing page

- **Done:** a new home page (`app/page.js`, `app/landing.module.scss`, `app/_landing/`), in the same Console system as the dashboard and docs.
  - **Hero:** "See who's looking. Never who they are." with one sentence, **Start free** and **Read the quick start**. Beside it, the signature: a live panel with the one-line script (the key in cool blue) and a "Right now" list of visits.
  - **One line, wherever you build:** tabs for HTML, EJS, React (Vite) and Next.js, each with the file, the exact line (real script address), a copy button and a link to its guide. Arrow keys move between tabs.
  - **Numbers you can explain:** a still of the Reports page (tiles, 14-day chart, top pages and sources) drawn from example numbers, labelled as an example, linking to How we count.
  - **Private by default:** what we store and what we never store, linking to Privacy.
  - **Count what matters to you:** custom events and the stats API, with snippets and guide links.
  - **Free to start:** the real limits (50,000 events a month, 5 websites, 30 days of raw events, reports kept, 10 API keys per website).
  - Footer links: Docs, Privacy, Free plan, Sign in.
- **Motion (GSAP):** one intro on load, at the docs' unhurried pace: the headline, sentence and buttons rise in, then the panel, the script line being written, the visits, and the count climbing. After that, a new example visit slides in every 4.2s, only while the panel is on screen and the tab is visible. Reduced motion: no movement, no arrivals. The same pre-paint guard as the docs (shown after 3s if the intro never runs; with JavaScript off it all shows).
- **Honesty:** no invented metrics, testimonials or logos; every example is labelled "Example data".
- **Tested:** lint and build clean (home page static); every link returns 200; browser checks 10/10 (intro plays and finishes, visits arrive with 4 rows kept, tabs by click and arrow key, copy, reduced motion, no-JS, no sideways scroll on a phone, no page errors). Screens checked light/dark at 1440px and 390px.
- **Next:** 9.3: a Docs link in the dashboard and "Learn more" links from each screen, the setup checklist, and React/EJS tabs on the website's Install page.

### 2026-12-08: Docs: a guide per setup, and GSAP motion

- **Setup guides (asked for: "differentiate Next.js and HTML… React, Next, actual HTML or EJS"):** the Install section now starts with **Choose your setup** (a card per stack, plus "not sure how your site is built?" hints from file extensions and `package.json`), then one guide each: **Plain HTML and site builders** (full `index.html` example, where to paste in WordPress/Webflow/Squarespace/Wix/Ghost), **Server templates** (EJS + Express step by step with `app.locals` and a head partial; the same line for Handlebars, Pug, PHP, Django, Rails, Laravel), **React** (Vite's `%VITE_WHOSLOOKING_KEY%` in `index.html` with `.env.development`/`.env.production`; CRA's `%REACT_APP_…%`), **Next.js** and **npm package**, each saying who it's for. The old script tag page is now **Script tag options**, the shared reference. New `<IngestCode>` puts the real script address into any snippet.
- **Motion (GSAP, asked for "a bit slower, not too slow"):** entrances 0.7s with a 0.07s stagger (`power3.out`), markers glide in 0.55s (`power3.inOut`), the phone menu eases in over 0.45s. The page's first blocks rise in on load and on every docs navigation; the sidebar's amber marker and the "On this page" marker glide instead of jumping. Settings live in `app/docs/motion.js`. Reduced motion: no movement and nothing hidden. A tiny inline script hides the article only until the entrance runs and shows it after 3s if it never does; with JavaScript off the text shows normally. Phone menu links stay tappable while they fade in.
- **Tested:** 25 pages build static, 0 broken links; docs checks 8/8; motion checks 11/11 (entrance runs and finishes, markers glide and land, on-this-page follows scrolling, reduced motion, no-JS, phone menu, no page errors).
- **Next:** the landing page (9.2).

### 2026-12-08: Phase 9.1: docs

- **Done:** public docs at `/docs`, written in MDX (`@next/mdx` with `remark-gfm` for tables and `rehype-slug` for heading links). 21 pages in 7 groups: getting started (introduction, quick start), install (script tag, Next.js, npm, live and development keys), track more (custom events, consent, identified mode, ignoring your own visits), reports (reading your reports, how we count), fix problems (debugging, troubleshooting with every error code), stats API (getting started, endpoints, errors and rate limits), account and data (privacy, free plan and limits, keeping and deleting data, your account).
- **Layout:** sections sidebar on the left (current page in amber), "On this page" on the right from 1280px (follows your scroll), previous/next links, and a "Docs menu" button on phones. One list (`app/docs/docs-nav.js`) drives all of them.
- **Writing:** task first, second person, plain words; every fact checked against the code (limits from `@whoslooking/schema`, SDK options, Worker error codes, API messages). Snippets that need an address (`<ScriptTag />`, `<NextLayout />`, `<CurlStats />`…) read `INGEST_URL` and `BETTER_AUTH_URL`, so the docs show the real addresses once deployed. Code blocks have a copy button.
- **Tested:** lint and build clean (all 21 pages static); link check: 0 broken links or anchors; browser checks: copy, on-this-page, next link, phone menu, no sideways scroll, no page errors. Screens checked in light and dark, 1440px and 390px.
- **Audit (for 9.2–9.5):** the home page is a headline and two buttons; nothing in the dashboard links to help; website tabs are cut off on phones; the sign-in preview has an empty first row; the API page carries reference docs that now live in `/docs/api`.
- **Next:** GSAP motion for the docs (asked for), then the landing page (9.2).

### 2026-12-07: Admins land on the admin dashboard after email sign-in

- **Done:** signing in with email and password now checks the account on the server (`app/(auth)/actions.js`, `afterSignInPath`). An admin (email in `ADMIN_EMAILS` and confirmed) goes to `/dashboard/admin`; everyone else goes to `/dashboard` as before. Sign-up and GitHub/Google sign-in are unchanged.
- **Tested:** a production build on :3005: the admin's email sign-in landed on `/dashboard/admin` and a member's on `/dashboard`. Test accounts removed afterwards.
- **Found:** the GitHub/Google sign-in errors were not from the code. This machine's DNS server (10.208.49.159) sometimes fails to look up the Neon database hosts (`EAI_AGAIN`), while public DNS (1.1.1.1, 8.8.8.8) finds them. Social sign-in writes to the database before it sends you to GitHub/Google, so it fails when that lookup fails.
- **Next:** the UI redesign.

### 2026-12-07: Phase 8: operator (admin) dashboard

**Done**
- **Spec + steps:** new "Operator (admin) dashboard" section in the spec (§4) and Phase 8 in STEPS.md.
- **Access:** `ADMIN_EMAILS` (comma-separated, `.env` / host env only) and a confirmed email. Checked in `proxy.js` before anything renders (asks Better Auth's `/api/auth/get-session` over HTTP, only for `/dashboard/admin`), so everyone else gets a real 404; the pages check again on the server. An **Admin** item appears in the account menu for admins only.
- **Pages** (`/dashboard/admin`): **Overview** (users with new this week and confirmed, workspaces, websites with active this week, events this month and today; free-tier capacity meters for events today vs ~3,300, events this month vs ~100,000, storage vs 1 GB; links to Cloudflare Queues and Neon usage; turned-away events by reason, 24 h). **Users** (search by name/email; confirmed, sign-in methods, workspaces, events this month, joined, last active). **Workspaces** (busiest first; usage meter; change the monthly limit, 0 pauses ingestion). **Websites** (last event, events in 30 days, turned away in 24 h). **Audit log** (who, target, before → after, when).
- **Audit log:** new `admin_audit_log` table (migration `20261207100000_admin_audit_log`, applied); limit changes are written in the same transaction as the change.
- **Paused workspaces (limit 0):** the Worker refuses with "Event collection for this workspace is paused" (instead of "used its 0 events"), usage emails skip them, and the owner sees a red "paused" banner and meter.
- **Found while testing:** pages with a prerendered shell send it (status 200) before the server can check access, so the check had to move to the proxy to give non-admins a true 404.
- **Tests:** lint and production build clean; Worker unit tests 28. End-to-end against a production build, verified across runs: unconfirmed admin email, non-admin and non-admin sub-page all 404; Admin link only for admins; overview totals match the database; capacity meters; user search and no-match; bad limit refused; a saved limit writes the audit entry. **Not yet confirmed end to end** (the internet connection kept dropping the database's WebSocket connections and every later run failed before reaching them): the "Paused" confirmation, the member's paused banner, the audit page, the websites page and the phone layout. Re-run before deploying.

### 2026-12-07: Phase 7.6: load test, cost check, and letting the database sleep

**Done**
- **Load test script:** `npm run load-test -w @whoslooking/ingest -- --key pk_test_…` sends realistic page views and custom events at a chosen concurrency to the Worker, waits for the queue to drain, and checks the database stored exactly what was accepted (each run tags its pages, so counts are exact). Reports throughput, latency, statuses, queue operations, and bytes per event.
- **Results** (local Worker → Neon): bursts of 300 and 500 requests and a 3,000-request sustained run; after the fix below, every accepted event stored, none doubled. Warm latency p50 12 ms, p95 19 ms; ~210 bytes per stored event with indexes.
- **Bug found and fixed:** the daily salt was created by whichever request came first; concurrent first requests raced and the losers crashed (500), which would happen every day at 00:00 UTC under traffic. Now one lookup is shared per Worker instance, and a lost race re-reads the winner. Unit test added.
- **Cron change (database can sleep):** the 10-minute rollup only touches the database when events arrived since its last run. The queue consumer sets a flag in Workers KV (`STATE` binding), the cron clears it and rebuilds; a failed rebuild sets it again; and it rebuilds at least every 6 hours as a safety net (KV reads can lag). Without the binding it behaves as before. Usage emails run with the rebuild (usage only changes when events arrive).
- **Dashboard:** Reports say **"Up to date."** when no events arrived since the last rebuild (instead of "Updated 3 h ago" looking stale), and switch to "Updated … ago. Next update in …" when a visit is waiting (polled). Docs updated (how-we-count, stats API).
- **Cost write-up:** [COSTS.md](./COSTS.md). Free Queues (10,000 operations/day, 3 per page view) is the first limit: ~3,300 page views/day across all users. Neon compute is second: free covers ~13 h awake/day, fine while building, not for sites with all-day traffic. Upgrade triggers recorded.
- **Tests:** Worker unit tests 28 (rollup gate: skip when idle, rerun after events, single write per flag, safety net, KV failure, write budget for a busy day; salt race). Through the real Worker: cron rebuilds once, then skips; one event → rebuild → skip. Dashboard (production build), 4 checks: "Up to date" when idle, a new event switches it to "Updated … ago", Rebuild now returns it to "Up to date". Test data removed.

### 2026-12-06: Free plan lowered to 50,000 events a month

**Done**
- Default `workspace.monthlyEventLimit` is now **50,000** (was 100,000), to fit the free Cloudflare Queues (10,000 operations/day) and Neon allowances while we run on them. Migration `20261206220000_lower_event_limit` changes the default and moves workspaces still on 100,000 down; limits raised by hand are kept. The meter, banners, emails and Worker read the limit from the database, so no other code changed.
- Docs: how-we-count.md "Usage limits", spec §free plan. Launch reminders added in [REMINDERS.md](./REMINDERS.md).

### 2026-12-06: Phase 7.5: email (verification, password reset, usage warnings)

**Done**
- **Provider:** Resend over its HTTP API (no SDK). `RESEND_API_KEY` and `EMAIL_FROM` go in `.env` only; without a key, emails are printed in the dev server's terminal, so every flow works locally. In production a missing key logs an error and never prints links.
- **Email confirmation (soft):** sign-up sends a link (24 h). Unconfirmed accounts can sign in and browse, but adding a website needs a confirmed email (checked in `createWebsite` and explained on the Add website page). A banner under the top bar names the address and offers "Resend email"; a bad or expired link says so and offers a new one; arriving from the link shows "Email confirmed". GitHub/Google accounts arrive confirmed.
- **Password reset:** "Forgot password?" on sign-in → `/forgot-password` (same answer whether or not the account exists) → email link (1 h, single use) → `/reset-password` → back to sign-in with "Password changed". Every other session is revoked and a "password changed" email is sent. Used or expired links land on the forgot page with an explanation.
- **Rate limits:** 3 reset / confirmation emails per 5 minutes per IP (Better Auth, Postgres-backed).
- **Usage emails:** the Worker's 10-minute cron emails workspace owners at 80% and at 100% of the monthly limit, once each per month. The email is claimed in one UPDATE (`usage_monthly.notifiedLevel`, migration `20261206210000_usage_notifications`) before sending, so overlapping runs can't double-send; a failed send undoes the claim. Worker reads `RESEND_API_KEY`, `EMAIL_FROM`, `APP_URL` (`npm run dev` copies them into `.dev.vars`).
- **Decision:** soft verification instead of blocking sign-in: people can look around immediately; only the step that creates ingestion capacity needs a confirmed address.
- Docs: how-we-count.md, "Accounts and email" and "Usage limits"; `.env.example`.
- **Tests:** Worker unit tests 21 (email wording and escaping, nothing claimed without a key, failed send undoes its claim once). End-to-end, production build with emails captured from the server log, 21 checks: confirmation email on sign-up, banner, Add website blocked, Resend, bad link, real link confirms, banner gone, form available; forgot password for an unknown address (same answer, no email) and a real one, reset link opens the form, new password saved, notice, password-changed email, other device signed out, old password refused, new one works, used link refused, 4th request in 5 minutes gets 429, phone layout. Usage emails through the real Worker cron on Neon, 8 checks: nothing under 80%, one email at 85%, not repeated, one at 100%, not repeated. Screenshots reviewed. Test data removed.
- **Note:** email/password accounts created before this step aren't confirmed yet; they keep their websites but need to confirm (link in the terminal locally) before adding another.

### 2026-12-06: Phase 7.4: data deletion

**Done**
- **Delete collected data** (website Settings, above "Delete website"): pick development (default), production or all, type the domain, and raw events, visits, hourly stats and turned-away counts for that choice are deleted in one transaction. The website, its keys and settings stay; tracking carries on. Owner only. It confirms with the number of events deleted.
- **Account page** (`/dashboard/account`, linked from the account menu): name, email (verified or not), sign-in methods, join date, workspaces with website counts and roles.
- **Delete account:** type your email; deletes you and every workspace only you belong to (websites, events, aggregates, keys, usage) in one transaction, clears the session cookies and lands on sign-in with "Your account and its data were deleted." If you own a workspace other people use, deletion is blocked with an explanation.
- **Decision:** clearing data doesn't refund this month's usage count; the count measures what was stored.
- Docs: how-we-count.md, "Retention" section.
- **Tests:** end-to-end against a production build, 14 checks: development is the default, button disabled until the domain matches, 575 development events cleared with their visits and stats while production and keys stay, account page content, the shared-workspace guard, account deletion removing user, workspace, website, events, sessions and usage, no auth cookie left, dashboard redirects to sign-in. Screenshots reviewed. Test data removed.

### 2026-12-06: Phase 7.3: usage limits

**Done**
- **Counting:** the queue consumer now inserts events and adds them to `usage_monthly` (workspace × UTC month) in **one transaction**, so a retried batch can't be counted twice. Migration `20261206200000_usage_limits` (applied) also backfilled this month's count from stored events.
- **Limit:** `workspace.monthlyEventLimit` (default 100,000; can be raised per workspace without a code change). All environments and debug events count. Past it, the Worker refuses events (403 `usage_limit_reached`, message says when it resets) and records them as "Monthly limit reached" on the Debug page (new `over_limit` reason). Usage is cached a minute per Worker isolate.
- **Dashboard:** a meter on the websites list ("85,000 of 100,000 events in December · Resets 1 January", amber, red when reached; `role="meter"`). From 80% a banner shows under the top bar on every signed-in page; at 100% it turns red (`role="alert"`).
- **Decision:** hard stop at 100% with warnings from 80%, rather than silently going over: predictable for a free plan. Email warnings come with step 7.5 (email).
- Docs: how-we-count.md, "Usage limits".
- **Tests:** Worker unit tests 16 (usage statement grouped by website and UTC month; limit check, its 1-minute cache and the month rollover). End-to-end with the local Worker and a production build: meter at 0, 3 real events counted exactly with the insert, warning banner and meter at 85% (also on website pages), refusal with 403 once the limit is reached, recorded on the Debug page, red banner, no sideways scroll at 390px. Screenshots reviewed (light, dark, phone). Test data removed.

### 2026-12-06: Phase 7.2: ingestion rate limits

**Done**
- Cloudflare rate-limit bindings on the Worker (`ratelimits` in wrangler.jsonc, `src/limits.js`): **600 requests a minute per IP**, checked before the body is read, and **6,000 a minute per site key**, checked after parsing. Past either: 429 with `Retry-After: 60`. Per-key refusals appear on the Debug page as "Rate limited" (new `rate_limited` reason, migration `20261206190000_rejection_rate_limited`, applied).
- **Max 5 site keys per request** (400 `too_many_keys`): random-key floods can't turn into database lookups. Unknown keys were already cached as misses.
- Both limiters **fail open**: a missing or failing binding never blocks analytics.
- Existing protections, for the record: 64 KB body, 50 events per request, strict schema, bot filter, allowed domains, unknown-key cache, auth endpoints rate-limited (Phase 1), stats API 120/min per key.
- **Tests:** unit test for `allowed()` (counts per key, fails open without a binding or on error). Real run on the local Worker with a low-limit config: 6 keys → 400; per key 5 × 202 then 429 with Retry-After; the refusals recorded as rate_limited; per IP, junk requests count too and get 429 before parsing. All 58 tests pass.

### 2026-12-06: Phase 7.1: retention

**Done**
- The Worker's daily cron (00:15 UTC) now deletes raw events older than each website's `retentionDays` (30) plus one day, in batches of 5,000 so no statement runs long (`@whoslooking/db/retention`). It also clears old stats API rate-limit rows.
- **Decision:** aggregates (`visit_session`, `stats_hourly`) are kept for the website's lifetime: reports and the API need them for long ranges, and they can't be linked to anyone once the 48-hour salt is gone. The event explorer, Events list and Debug page (raw events) show nothing past retention. Written up in how-we-count.md, "Retention".
- **Tests:** PGlite test (expired events go, the margin day stays, a 90-day website keeps its 40-day-old event, batch size 1 proves the loop, aggregates untouched). Real run: the local Worker's daily cron against Neon deleted a 45-day-old event and kept a 2-day-old one. All tests pass.

### 2026-12-06: Stats API

**Done**
- **Secret API keys per website** on a new **API** page (in the website's sections, between Install and Settings): name a key, create it, copy it from a highlighted panel that says it won't be shown again. Listed by name with its first characters (`sk_AbCdEf…`), created and last-used times. Revoke asks first and takes effect at once. Up to 10 active keys per website. Only a SHA-256 hash is stored (`api_key`, migration `20261206170000_stats_api_keys`, applied to Neon).
- **Endpoints** under `/api/v1` (GET, `Authorization: Bearer sk_…`; the key picks the website): `/stats` (with the previous period), `/timeseries` (hour or day, local dates, zeros filled, current bucket marked partial), `/breakdown/<dimension>` (11 dimensions, `limit`), `/realtime`, `/events`, `/events/<name>/properties`. Same queries as the dashboard, so the numbers match. Filters: `range`, `from`/`to`, `env`, plus `limit` and `interval`.
- **Strict and explanatory:** unknown parameters, bad dates, mixed range/from, and too-long hourly ranges get 400 with a message saying what to fix; a `pk_` site key gets "that's a public key"; unknown dimensions list the valid ones.
- **Servers only:** requests carrying `Origin` or `Sec-Fetch-Site` (every browser) get 403, so keys don't end up in page source. No CORS headers.
- **Rate limit:** 120 requests a minute per key, counted in Postgres (`api_rate_limit`, old windows cleaned up as it goes), with X-RateLimit headers and 429 + Retry-After.
- **Docs:** on the API page (curl and Next.js server-component examples with the real base URL, endpoints, parameters, an example answer, limits and errors) and in [docs/stats-api.md](../docs/stats-api.md).
- **Tests:** end-to-end on a production build with 30 days of demo data, 44 checks: nav, empty state, name required, key shown once and focused, only the start listed, only the hash stored, gone after reload; 401s (none, public key, unknown key, revoked), 403 for an Origin header and for a real in-page fetch; `/stats` visitors and page views equal the dashboard tiles (1,774 and 5,619); production empty while demo data is development; timeseries sums to stats, 30 daily rows, last partial, 24 local hourly rows for yesterday; breakdown limit/sorting, top page equals the database; countries, realtime, events, properties; parameter errors; 429 after 120 requests; last used shown; revoke confirm and focus. Light, dark and phone screenshots reviewed. Lint and build clean. Test data removed.

**Suggestions for next step**
- **Deploy** (Cloudflare queues, Worker `DATABASE_URL` secret, dashboard hosting, ingest domain and `INGEST_URL`, production OAuth). The API's base URL comes from `BETTER_AUTH_URL`, so it's right once the dashboard has its domain.
- Later for the API: an npm client (`@whoslooking/api`) and filters by page or source.

### 2026-12-06: Report freshness and "Rebuild now"

Alausa noticed "Right now" showed a visit while the overview didn't. Cause: the overview comes from rollups rebuilt by the Worker's 10-minute cron, which doesn't run under `wrangler dev`.

**Done**
- **Freshness line** at the end of the Reports filter row: "Updated 4 min ago. Next update in about 6 min." Every rollup that reaches the present records its time in a new one-row table `rollup_state` (migration `20261206150000_rollup_state`, applied to Neon); backfills of past days don't touch it.
- **Reports refresh themselves:** the page checks every 30 seconds (while visible) and refreshes in the background when a newer rebuild has landed. No reload needed.
- **Rebuild now** (local only): shown under `next dev`, or `next start` with `ALLOW_MANUAL_REBUILD=true`; runs exactly what the cron runs and refreshes the page. Hidden, and refused by the API (403), in a deployed dashboard. The line then reads "Not automatic when running locally."
- The "Visits are arriving" notice says to press Rebuild now when running locally.
- API: `GET /api/websites/:id/rebuild` (last rebuild time), `POST` (rebuild, local only); signed-in members only.
- Docs: how-we-count.md, "How fresh the numbers are".
- **Tests:** rollup tests 10 (1 new: rolling runs mark reports fresh, backfills don't). End-to-end on production builds, 16 checks in both modes: events not counted before a rebuild; deployed mode shows the next update, no button, POST refused, and the page picks up a cron rebuild by itself (page views 0 → 3 without reload); local mode's Rebuild now gives page views 3 and visitors 2, keeps the filters in the URL, says "just now"; no sideways scroll at 390px. Screenshots reviewed (dark, light, phone). Lint and build clean. Test data removed.

### 2026-12-06: Consent banner

**Done**
- **Built-in consent banner.** Add `data-consent="banner"` to the script tag (or `consent: "banner"` with npm). A small card in the corner asks "Count your visit?" with "No thanks" and "Allow" side by side at the same size. Nothing at all is sent until the visitor allows it; declining drops anything queued.
- **Asks once.** The answer is kept in the visitor's browser (`localStorage.whoslooking_consent`, only "granted" or "denied"). A visitor who allowed is counted straight away on later visits; one who declined isn't asked again. Visitors with Do Not Track or Global Privacy Control are never asked and never counted. `whosLooking.showConsent()` reopens it from a "Privacy settings" link.
- **Looks like part of the site:** shadow DOM (the site's CSS can't break it), borrows the site's font, follows light/dark mode, fits phones. Site owners can change the title, text, button labels, policy link (only `https://` or `/` URLs), position (bottom-right, bottom-left, bottom), accent colour and theme with `data-consent-*` attributes. All text is set as text, never HTML.
- **Size:** the banner is a separate bundle (`consent.js`, 2.2 KB gzipped) served by the Worker and loaded only on sites that use it, and only until the visitor answers. `t.js` stays under its 2 KB budget (2041 B).
- **Install guide:** an "Ask visitors for consent first" switch adds `data-consent="banner"` to the HTML and Next.js snippets and explains the options and the privacy settings call.
- `whosLooking.blocked()` now also says "consent denied", so the banner isn't shown again to someone who said no.
- Docs: SDK README (banner section, attributes, npm usage) and how-we-count.md ("Optional: asking for consent": what's stored, why it's a preference not an identifier, and that reports then count only visitors who said yes).
- **Tests:** SDK unit tests 12 (4 new: answer remembered, declining drops the queue and is remembered, Do Not Track beats a stored grant, blocked storage). Browser end-to-end in real Chrome, 27 checks: banner on first visit, nothing sent before an answer, site font, equal buttons, keyboard, decline (closes, sends nothing, not asked again), Privacy settings reopens it (once), Allow sends the page view, next visit counted without asking, Do Not Track (no banner, no consent.js), dark mode, custom title/policy/accent/position, `javascript:` policy URL refused, phone width. Install-guide switch end-to-end on a production build (HTML and Next.js snippets, keyboard, no sideways scroll at 390px). Worker serves /consent.js with the same headers as /t.js. All 57 unit tests pass, lint and build clean. Test data removed.

**Suggestions for next step**
- **Stats API** (agreed next): per-website read-only keys, `/api/v1/stats`, `/timeseries`, `/breakdown/<dimension>`, `/realtime`, event properties, with docs in the dashboard.

### 2026-12-06: Phase 6: developer tools

**Done**
- **Debug page** (new section under each website): incoming events from the last 24 hours, newest first, polled every 3 seconds while the tab is visible. Debug events or all, both environments or one, pause/resume. Open any row for every stored field: page, referrer, campaign, short visitor ID, country, device, browser, OS, properties, and whether it counts in reports.
- **Turned away** (on the Debug page): the Worker now records rejections it can tie to a website (domain not allowed, with the hostname; revoked key; invalid event, with the first validation error; filtered as a bot) in `ingest_rejection`, counted per hour, reason and detail, after the response (`waitUntil`) so it never slows or breaks ingestion. Listed with the exact message the browser got. No visitor data stored; 30-day cleanup in the daily cron.
- **Events page:** custom events in the selected range with count and unique visitors; pick one to see each property's top values (with "(not set)" for events without it). Same filters as reports; the selected event survives range changes.
- Sections are now Reports, Events, Debug, Install, Settings.
- **Tests:** Worker 14 (5 new for rejections). End-to-end with the local Worker and the production dashboard, 18 checks: empty states; real events sent to the Worker (debug page view and custom event with properties, a normal page view, a disallowed domain twice, a bot, an invalid event) get 202/403/400 as expected; the stream updates without reloading and shows only debug events; Turned away lists all three reasons with hostname, field and counts; event details show properties; All / Production filters; debug events stay out of the rollups; the explorer's plan breakdown equals a direct database count; the selected event survives a range change; no sideways scroll at 390px. Screenshots reviewed (light, dark, mobile); the mobile Turned away table was fixed after review. All 53 unit tests pass, lint clean. Test data removed.

**Suggestions for next step**
- **Deploy** (Phase 7 hardening can follow): Cloudflare login, create the queues, set the Worker's `DATABASE_URL` secret, deploy the dashboard, pick the ingest domain (and set `INGEST_URL`), production OAuth callbacks.
- Raw event retention (delete after `retentionDays`) is still to build; it belongs with deploy.

### 2026-12-06: Phase 5: reports

**Done**
- **The website page is now its reports.** Sections under the title: Reports, Install (keys and snippets, moved from the old website page) and Settings. A new website lands on Install.
- **Filters** in one row: Today, Yesterday, 7 days, 30 days, Custom (two dates), and Production / Development. They live in the URL, so a view can be bookmarked or shared. Days follow the website's timezone. While new numbers load, the old ones stay in place, dimmed (no skeleton flash).
- **Overview:** visitors, visits, page views, bounce rate and visit length, each with its change from the period before (green or red by whether that's good; bounce rate in points). A range that runs to now is compared with the same elapsed time. Clicking a tile switches the chart.
- **Trend chart:** one series on one axis (hourly for one or two days, daily otherwise), a 2px amber line over a 10% wash, a crosshair and readout on hover, arrow keys read every point, a "Show as table" view, and the still-in-progress hour or day faded and marked "so far". Built by hand in SVG, no chart library.
- **Breakdowns:** Pages (top, entry, exit), Sources (sources, mediums, campaigns), Locations (country names), Devices (devices, browsers, OS) and Custom events; each row washed by its share of the top row. Tabs work with arrow keys.
- **Right now:** visitors in the last 5 minutes and pages viewed in the last 30, from raw events; refreshes every 15 seconds while the tab is visible (`GET /api/websites/:id/live`, signed in and member only).
- **Setup status (from Phase 6):** a website with no events shows "Waiting for your first visit" with a link to the snippet; it checks every 5 seconds and turns into reports by itself when the first event lands. The Install page shows the same status. Events in but not yet aggregated show "Visits are arriving. Reports update every 10 minutes."
- **Demo data:** `npm run demo-data -w @whoslooking/db -- --website <id>` adds 30 days of made-up visits to that website's Development environment only (visitor IDs start with `demo_`), then rebuilds reports; `--remove` deletes exactly those.
- **Bug found and fixed:** Prisma's driver sends a JavaScript Date as local wall-clock time without its offset, which shifted every report range by the machine's UTC offset (an hour here). Report queries now send exact UTC strings and cast them in SQL. The end-to-end test now compares the page's numbers with the database so this can't come back silently.
- **Tests:** end-to-end on a production build, 24 checks: setup state and its self-refresh, environment default, demo data, tile numbers equal to direct database queries (7 days and today), chart hover and keyboard readout, metric switch, 30 days / Today (hourly) / custom ranges, environment switch, tab keyboard, no sideways scroll at 390px, `--remove` leaves nothing. Light, dark and mobile screenshots reviewed. All test data removed. Unit tests: 48 pass. Lint clean.

**Decided**
- "Visits" in the interface for what the docs call sessions: plainer for site owners.
- Unique visitors in a range = distinct visitors among sessions that started in it (documented). In cookieless mode that counts a person once per day they visit.
- Real-time: visitors in the last 5 minutes (as documented) plus pages from the last 30; STEPS updated to match.

**Suggestions for next step**
- **Phase 6, developer tools:** the live debug view (events flagged `debug`, as they arrive), the event explorer (custom events with property breakdowns), and the ingestion error log per site.
- Or **deploy**: Worker (queues, `DATABASE_URL` secret), the dashboard, a domain for the ingest URL, production OAuth callbacks.

### 2026-12-05: Phase 4: sessions and hourly rollups

**Done**
- **`visit_session` table.** One row per visit, derived from raw events by the rules in `docs/how-we-count.md`: a new session after a gap of more than 30 minutes; start, end, duration, page views, custom events, bounce, entry and exit page; one source from the first page view (`utm_source`, then `ref`, then the referrer with friendly names, else Direct / None); plus medium, campaign, country, device, browser and OS. Debug events left out; environments kept apart.
- **`stats_hourly` table.** Counts that add up across hours, per website, environment, UTC hour and dimension value (total, page, event, source, utm_medium, utm_campaign, country, device, browser, os): page views, custom events, sessions, bounces, total duration, entries and exits. Event counts use the event's hour; session counts use the hour the session started.
- **Friendly source names** live in one Postgres function, `whoslooking_source_name(host)` (Google, Bing, DuckDuckGo, Facebook, X (Twitter), LinkedIn, Reddit, YouTube, Hacker News, GitHub, ChatGPT, Claude, Perplexity…).
- **Rollup job.** `packages/db/src/rollup.js` (plain SQL, exported as `@whoslooking/db/rollup`). The Worker cron runs it every 10 minutes for the last 26 hours, in one transaction behind an advisory lock. Older hours are closed and never touched.
- **Backfill / recompute.** `npm run rollup -w @whoslooking/db -- --from 2026-12-01 --to 2026-12-05` (UTC days or hours; one transaction per day). With no flags it does what the cron does. It refuses to start before the oldest raw event unless `--force`, so it can't empty hours whose events have been deleted.
- **Tests (9, on real Postgres in-process via PGlite, all migrations applied).** Each rule: the 30-minute edge, bounce, one-event duration, source order, debug and environments, batch ordering by client clock, identified sessions across midnight, friendly names. Consistency on a seeded random 3-day dataset: sessions match an independent JS implementation of the rules; totals == raw counts; every dimension adds up to the same totals; rebuilding twice, or in one transaction instead of daily chunks, gives identical rows; the rolling rebuild leaves closed hours alone even after their raw events are deleted. Checked that the tests fail if the gap rule is broken.
- **End to end:** events sent through the local Worker → queue → Neon, cron triggered: two sessions with the right source, entry/exit and bounce; totals right; debug page absent. Test data removed.
- Migration `20261205150000_sessions_and_hourly_stats` applied to Neon.

**Decided**
- **Sessions are stored, not computed on the fly.** Unique visitors don't add up across hours, so reports count them from `visit_session` (distinct visitor IDs in the period); everything else comes from `stats_hourly`.
- **Rebuild, don't increment.** Each run deletes and rebuilds its range from raw events, so late events, retries and fixes always end in the same numbers.
- **No midnight rule in code:** cookieless visitor IDs change at midnight UTC anyway (daily salt), so those sessions split there by themselves; identified sessions carry on.
- Documented limits in how-we-count: half- and quarter-hour timezones round a day's edges to the hour; an identified session that runs for more than about a day without a break stops gaining events.

**Suggestions for next step**
- **Phase 5: reports.** Overview (visitors, sessions, page views, bounce rate, average duration) with a date range picker in the website's timezone, then top pages, sources, locations, devices and custom events, all read from `stats_hourly` and `visit_session`.
- Event retention (deleting raw events after `retentionDays`) isn't built yet; it belongs with Phase 6 or the deploy step. The rollups keep closed hours after their events go.

### 2026-12-05: Renamed to whosLooking

**Done**
- Product name **whosLooking** everywhere in the UI: top bar, auth pages, and every tab title (root `title.template` is `%s · whosLooking`; pages set only their own name).
- Packages: `@repo/*` → `@whoslooking/schema`, `@whoslooking/db`, `@whoslooking/sdk`; root package `whoslooking`. App workspaces stay `web` and `ingest`.
- Worker `whoslooking-ingest`, queues `whoslooking-events` / `whoslooking-events-dlq`.
- Script: global `window.whosLooking`, console prefix `[whosLooking]`, opt-out `localStorage.whoslooking_ignore`. Install guide snippets updated.
- Docs: spec and progress headings, SDK README, new root README (replaces the create-next-app text).
- Not renamed: the repo folder (`web-analytics`) and the GitHub repo (`webMe`).

**Verified**
- All tests (9 + 22 + 8), lint and web build pass; the lockfile has no `@repo/` left. Browser test of the script against the local Worker: 10/10 under the new names.

### 2026-12-05: Install guide on the website page

**Done**
- New **Install** section on `/dashboard/websites/[id]` (`InstallGuide.js`), with the website's own key filled in:
  - Tabs: **HTML** (one `<script>` tag for the `<head>`; also covers Vite, plain React, WordPress) and **Next.js** (`next/script` in `app/layout.js`). The tabs support arrow keys (ARIA tabs pattern).
  - A **Live site / Local development** switch picks the production or development key.
  - Copy buttons on every snippet; a custom-event snippet; a "check that it works" tip (`data-debug`).
- The snippet address comes from `INGEST_URL` (added to `.env.example`), falling back to `http://localhost:8787` (wrangler dev) until the Worker is deployed.
- Removed "The tracking script that uses them comes next" from the keys section.
- Script: finds its own tag by selector if `document.currentScript` is ever empty (1,892 B gzipped).
- npm isn't offered in the dashboard yet: `@repo/sdk` isn't published, so `npm install` would fail.

**Verified**
- Chrome, end to end: the snippet defaults to the live key and the ingest URL; the arrow key switches to Next.js; the development switch swaps the key; the copy button copies the exact snippet; that copied snippet, pasted into a page on localhost, stored a page view for the website (development). Light/dark/mobile screenshots checked; test user and rows removed.

**Next**
- Set `INGEST_URL` in `.env` (and in production) once the Worker is deployed.
- "Waiting for first event" setup status on the website page.

### 2026-12-05: Phase 3 tracking script

**Done**
- `packages/sdk` (`@repo/sdk`), plain JS, no dependencies. 1,854 B gzipped (the build fails above the 2 KB budget).
  - Automatic page views, including SPA route changes (wraps `history.pushState`/`replaceState`, listens for `popstate`). Hash changes and repeated URLs aren't counted twice. Only the first page view carries `document.referrer`.
  - `track(name, props)` checks names and props against the schema limits in the browser, so one bad call can't get a whole batch rejected. Invalid props are dropped with a console warning.
  - Batching: queued for 1s, up to 50 events and under 60 KB per request. Sent with `fetch` (keepalive, no credentials, text/plain so there's no CORS preflight), and with `sendBeacon` when the page is hidden or closed.
  - Debug mode logs each event and the server's answer, and flags events `debug`.
  - Respects Do Not Track and Global Privacy Control by default. Opt-in consent mode (`consent(true)`). Owners can exclude their own browser with `localStorage.analytics_ignore = "true"`.
  - `identify(id)` for identified mode.
  - Two ways in: a script tag (`<script defer src=".../t.js" data-key="...">`, with options as data attributes and a pre-load call queue) or npm (`init`, `track`, `pageview`, `identify`, `consent`, `flush`; safe during server rendering).
- The ingestion Worker serves the script at `GET /t.js` (cached 1h in browsers, 1 day at the edge). The script finds the endpoint from its own URL, so there's one host to deploy. `npm run dev`/`deploy -w ingest` build the SDK first; build output is gitignored.
- Usage docs: `packages/sdk/README.md`.

**Verified**
- 8 unit tests (fake window): payloads pass `parseIncoming`, SPA dedupe, prop cleaning, batch and size splitting, beacon on hide, DNT/GPC/opt-out, consent, debug/identify, bad key.
- End-to-end in Chrome against the local Worker and Neon (10 checks): the script loads from `/t.js`; page view with referrer and `ref` tag; SPA route change with `utm_source` (unlisted query dropped); custom event with props; queued pre-load call; the closing tab's page view arrives; the production key on localhost is refused with `domain_not_allowed` and nothing is stored. Test rows deleted.
- Note: headless Chrome is (correctly) filtered as a bot; tests use a normal Chrome user agent.

**Next**
- Show the install snippet on the website page once the Worker has a URL (replaces "The tracking script that uses them comes next"), plus a "waiting for first event" setup status.
- Phase 4: sessions and rollups.

### 2026-12-05: Dashboard redesign (Hallmark + Emil + frontend-design + canvas-design)

**Done**
- Direction: `product-md/design/instrument-quiet.md` (design philosophy) and `instrument-quiet.png` (visual board). Hallmark dealt the **Console** theme: graphite in dark mode, its paper colourway in light mode. Amber marks a person's action (primary button, current nav item), cool blue marks what the system issued (site keys, counts). Open Sans stays for reading; Geist Mono only for keys and figures.
- System: `styles/globals.scss` now has the full token set (surfaces in three steps, ink levels, accent/cool/ok/danger with soft tints, radii, type scale, 4px spacing, durations). Old token names kept, so the auth pages follow automatically. New `styles/controls.scss` holds shared mixins (buttons, fields, panel, focus ring, press feedback, spinner, skeleton, page container, sr-only), built on the `respond`/`lgrespond` breakpoints.
- Icons: `lucide-react`.
- Shell: new `app/dashboard/layout.js` with a sticky top bar (logo mark, Websites nav with an amber current-page rule, account menu with name, email and sign out).
- `/dashboard`: a websites table (name, domain, timezone, date added) where the whole row is clickable, the count of websites, an empty state, a skeleton while loading, and a deleted notice. Columns collapse on smaller screens.
- `/dashboard/websites/[id]`: breadcrumbs, domain and timezone with icons, and the key ledger (production and development rows in one panel, state chips, keys in mono on a sunken well, copy button with a tick that cross-fades in).
- `/dashboard/websites/new` and `/settings`: full-width panels with a label column and a fields column, a sticky save bar, and a delete section with a warning icon.
- Motion: press scale 0.97, hover only on fine pointers, the menu enters with `@starting-style`, everything reduced under `prefers-reduced-motion`.

**Fixed (found while testing)**
- Saving settings with **Identified mode** unchecked failed silently: the form sends `""`, which the schema rejected, and the error had nowhere to show. The schema now accepts `""` (new test, 22 passing), and the settings form shows any error for a field without its own message slot.

**Verified**
- Lint and build clean. Hallmark sloplint (app scope): 0 FAIL.
- Puppeteer pass on a production build: sign up, empty state, account menu, add website (validation error + success), copy key, list with 2 rows, settings save, delete. Screens captured light/dark at 1280px and 390px. Test users removed afterwards.

**Next**
- Colours are still tokens only: swapping the palette later means editing the `:root` block in `globals.scss`.
- The auth pages and the home page only picked up the new tokens; they weren't redesigned.

### 2026-12-05: Phase 2 ingestion Worker built and tested locally

**Done**
- `apps/ingest` Cloudflare Worker (`analytics-ingest`):
  - `POST /e` takes one event or a batch (max 64 KB; `text/plain` accepted so `sendBeacon` skips the CORS preflight). Also `GET /health` and the `OPTIONS` preflight.
  - Validates with `parseIncoming` from `@repo/schema`.
  - Site key lookup joins `site_key` → `environment` → `website`, cached 60s per isolate (unknown keys 30s).
  - Hostname check: production keys accept the domain, its subdomains and the extra domains, and the `Origin` header must match too when sent. Development keys accept any host.
  - Enrichment: country from `request.cf.country`, browser/OS (major version only) from the user agent, device type from screen width, external referrer host, UTM tags and `ref`/`source`, allow-listed query params only.
  - Visitor ID: `sha256(daily salt | website | IP | UA)` → 32 hex. Identified mode: `"i"` + hash of the site's own ID. IP and raw UA are never stored.
  - Bots (user-agent match) get a normal 202 and nothing is stored.
  - Events go to the `analytics-events` queue; the consumer writes them in one multi-row INSERT (up to 1,000 rows per statement). 5 retries, then a dead-letter queue.
  - Daily cron at 00:15 UTC deletes salts older than 48h.
  - Errors carry a code and a plain message: `invalid_json`, `invalid_payload` (with field details), `unknown_key`, `revoked_key`, `domain_not_allowed`, `payload_too_large`. Partial batches return 202 with `accepted` plus the rejected events.
- `npm run dev -w ingest` copies `DATABASE_URL` from the root `.env` into the gitignored `apps/ingest/.dev.vars`, then starts `wrangler dev`.
- Tests: 9 unit tests (`npm test -w ingest`). End-to-end against Neon via `wrangler dev`: 10 request cases plus the cron handler behaved as designed; the 4 accepted test events landed with the right fields and were deleted afterwards.

**Decided**
- OS and browser versions are stored as major versions only (less fingerprintable, enough for reports).
- The `event` table is not partitioned; with 30-day retention a plain indexed table is enough for v1.

**Next**
- Deploy needs a Cloudflare login: `npx wrangler login`, create the `analytics-events` and `analytics-events-dlq` queues, `npx wrangler secret put DATABASE_URL`, `npm run deploy -w ingest`.
- Phase 3: the tracking script (`packages/sdk`), which can be built and tested against the local Worker before deploying.

### 2026-12-05: Website settings; Phase 1 complete (except OAuth prod setup)

**Done**
- **`/dashboard/websites/[id]/settings`**, linked from the website page:
  - **General:** name, domain (normalised, duplicate-checked), timezone.
  - **Tracking:**
    - **Extra domains:** other hostnames allowed to use the live key, one per line. Subdomains of the main domain are dropped because they're already allowed, and duplicates are removed.
    - **Query parameters to keep:** `utm_*`, `ref` and `source` are dropped from the list because ingestion always reads them.
    - **Identified mode**, with a consent note.
  - **Data:** 30-day retention, shown read-only (free plan).
  - **Delete website:** owner only. The button stays locked until the exact domain is typed. Deleting cascades to environments, keys and events. The user lands on the dashboard with "Website deleted."
  - After saving, the form shows the cleaned-up values so it's clear what was stored.
- `parseWebsiteSettings` / `WebsiteSettingsSchema` live in `@repo/schema`, sharing field rules with "Add website". 4 new unit tests (21 total).
- Server functions `updateWebsite` (any member) and `deleteWebsite` (owner + typed confirmation) both re-check access on the server.
- **End-to-end tests:** settings passed 20/20 (validation, save, cleaned values, persistence after reload, website page updated, delete lock, deletion, old URL not found). Add website was re-run: 19/19.

**Also started (Phase 2 groundwork)**
- `event` table (normalised raw events) and `daily_salt` table migrated (`events_and_salts`).
- `apps/ingest` workspace created with `wrangler` 4.171 and `@neondatabase/serverless` 1.2.2. `.dev.vars` is gitignored.

**Notes**
- A test bug, not an app bug: the "landed on the website page" check also matched `/dashboard/websites/new`. Fixed with `(?!new$)`.
- Migration folder order: `events_and_salts` (12:07) sorts before the hand-written `website_unique_domain` (13:00, an invented timestamp). They're independent, so a fresh database builds fine either way. In future, hand-written migrations get the real current time.

**Next step**
- Phase 2 ingestion: the Worker's `POST /e`, key lookup, enrichment, visitor hashing, bot filter, queue → Neon.

### 2026-12-05: Add website + site keys; font switched to Open Sans

**Done**
- **`/dashboard/websites/new`:** name, domain and timezone.
  - The timezone list shows every IANA zone with its current UTC offset and defaults to the browser's zone.
  - Errors appear per field, and typed values survive a failed submit.
- **Saving** is a Server Action (`createWebsiteAction`). It checks the session and workspace membership itself, because Server Actions are public endpoints. One transaction then creates the website + production and development environments + one key each.
- **`/dashboard/websites/[id]`:** shows both keys with copy buttons. Non-members get the not-found page.
- **Dashboard:** lists websites and has an empty state that leads to "Add website".
- **`packages/schema/src/website.js`** (shared with ingestion later):
  - `normalizeDomain` handles input like `https://www.Example.com/x` → `example.com` and turns unicode into punycode. It rejects localhost, IPs and single-label names.
  - `NewWebsiteSchema` and `parseNewWebsite`.
  - `SITE_KEY_PATTERN` (`pk_(live|test)_` + 24 URL-safe chars). The event schema now uses it too, so malformed keys are rejected before any DB lookup.
- **DB:** migration `website_unique_domain` adds a unique (workspaceId, domain) rule, so duplicate domains are impossible even with two requests at once. The free-plan limit of 5 websites per workspace is enforced inside the transaction.
- **Font:** Open Sans (Google, via `next/font`, variable weights) for all text. Geist Mono stays for code (keys, paths). The `--font-body` token points at it.
- **Tests:**
  - 17 unit tests pass (7 new for domains, timezones, keys).
  - A browser end-to-end run (puppeteer + local Chrome) passed 19/19: sign-up, empty state, validation errors, the picked timezone surviving an error, domain normalization, key formats, copy to clipboard, duplicate refused, dashboard list, signed-out redirect, and another user unable to see the keys.
  - All test data deleted afterwards.

**Bugs caught by the end-to-end test**
- **The timezone reset to UTC−12 after a validation error.** React 19 resets forms after an action, and a controlled `<select>` doesn't re-sync. Fixed with an uncontrolled select using `defaultValue` (the reset restores it). Without the test this would have silently saved the wrong timezone.
- **Prisma's 2s default to start a transaction was too short for Neon** (local → us-east-2, with occasional cold starts), and sign-up failed with P2028. Raised to `maxWait 10s / timeout 20s` in `packages/db`.
- `db:migrate` passed `--name` to `prisma generate`. Generate now runs from `postdb:migrate`.

**Notes**
- Prisma Migrate refuses a migration that adds a unique constraint in a non-interactive shell, so this one was hand-written. `migrate diff` confirmed the DB matches the schema.
- Testing on a second port needs `BETTER_AUTH_URL` set to that port, because the origin check rejects other origins (correctly).
- A not-found page inside a streamed (Suspense) route returns HTTP 200 with `noindex`, not 404. Nothing leaks, but if a real 404 status matters later, move the access check before the stream starts.

**Suggestions**
- The website settings page (allowed hostnames, identified mode, retention, delete website) is the last Phase 1 item. It fits naturally into the dashboard redesign, so do it as part of that.
- Save the end-to-end script into the repo (`apps/web/e2e/`) with puppeteer as a dev dependency, so these flows can be re-run before each phase.

### 2026-12-05: Auth pages reviewed with Hallmark + Emil design-engineering

**Done**
- Hallmark `sloplint` went from **4 FAIL + 8 REFLEX to clean**.
  - Fixed: the focus ring faded in, so focus is now an instant `outline`.
  - Fixed: disabled buttons used opacity only; they now change fill, ink and cursor.
  - Fixed: `overflow-x: hidden` + `100vw` became `overflow-x: clip`.
  - Fixed: the Hallmark stamp was missing.
  - Fixed: spacing was off the 4px scale.
- Judged gates fixed:
  - Input borders were 1.3:1 against the page (WCAG asks 3:1). New `--field-edge` token: #8a8a8a light, #6b6b6b dark.
  - Placeholders were faded below readable contrast.
  - The font literal moved into `--font-body` / `--font-code` tokens.
  - The sample name "Ada Lovelace" became "Your name".
- Emil polish:
  - Press scale 0.97.
  - Spinner on the busy button.
  - The password toggle keeps the cursor in the field.
  - Errors drop in with `@starting-style` (200ms ease-out).
  - The feed's tint flash moved to an opacity-only layer (no background animation).
  - Reduced motion keeps fades and drops movement.
  - All hover effects only on hover-capable devices.
  - Autofill stays on theme. `::selection` and caret use the accent.

**Notes**
- Hallmark's render tier (puppeteer) isn't installed, so visual checks were done with headless Chrome screenshots (dark desktop, light 390px).
- The Google "G" keeps its four brand colours as SVG fills. Google's brand rules require it, so it's an asset, not a theme colour.

### 2026-12-05: Sign-in / sign-up redesign

**Done**
- New shared `(auth)/layout.js`:
  - Left side: the form, with a small "Analytics" link home.
  - Right side (≥ 1024px only, via `lgrespond(lg)`): a product preview with a headline about cookieless counting and a sample "live visits" list. The newest row arrives once on load; reduced motion is respected.
- Form improvements:
  - Placeholders on every field.
  - GitHub and Google brand icons (`(auth)/icons.js`).
  - Show/hide password toggle and a "10+ characters" hint on sign-up.
  - Only the button that was clicked shows its loading text ("Connecting to GitHub…", "Signing in…").
  - Errors appear in a tinted box.
  - Visible keyboard focus everywhere and a slight press effect on buttons. Hover effects only on devices that hover.
- Colours and font unchanged: everything still reads the CSS variables, ready for re-theming.
- Checked with screenshots at 1440, 1280 and 390px (phone), in dark mode.

**Suggestions**
- When the new colours/font land, the showcase panel is where the brand should show most. Keep the form side quiet.
- Swap the sample visits for real ones from the user's site once ingestion exists? Probably not worth it on a sign-in page; keep them static.

### 2026-12-05: Auth hardening (breached passwords + rate limits)

**Done**
- **Breached-password check:** Better Auth's `haveIBeenPwned` plugin runs on sign-up (plus password change/reset once those exist). Only the first 5 characters of the password's SHA-1 hash leave the server (k-anonymity). The user sees: "This password has appeared in a data breach. Please choose a different one."
- **Rate limits in Postgres:** new `rate_limit` table (migration `auth_rate_limit`), so counts are shared across serverless instances. Rules per IP:
  - 100 requests / 10s overall.
  - **sign-in 5 / 60s.**
  - **sign-up 5 / 5 min.**
  - Enabled in dev too, so we test what we ship.
- `db:migrate` now also runs `prisma generate`.
- **Tested** on a separate production build (port 3005):
  - `password1234` is rejected with 400 `PASSWORD_COMPROMISED`.
  - A strong password signs up fine (200).
  - Sign-in attempts 1–5 get 401 and 6+ get 429. A different IP is unaffected.
  - The form shows both error messages.
  - Test user, workspace and rate-limit rows deleted afterwards. Lint and tests pass.

**Gotchas caught**
- **Prisma 7's `migrate dev` no longer regenerates the client.** Better Auth then reported "schema mismatch: missing table rateLimit" even though the table existed. Fixed by chaining `prisma generate` into `db:migrate`. A dev server that is already running must be restarted after any migration.
- **Better Auth's built-in sign-in limit (3 / 10s) was too weak here.** Each attempt takes ~4s (scrypt hashing plus local → us-east-2 Neon round trips), so the window expired between attempts and allowed ~18 guesses/min. That's why the custom 60s / 5-min windows exist.
- Client IP comes from `X-Forwarded-For` only when it holds a single value. A spoofed multi-hop chain is ignored, which is correct behind Vercel/Cloudflare. If we later sit behind multiple proxies, set `advanced.ipAddress.trustedProxies`.

**Suggestions**
- If the HIBP service is unreachable, sign-up fails rather than skipping the check. That's the safer default; revisit only if it causes real problems.
- Later: add a short "try again in N seconds" message using the `X-Retry-After` header.

### 2026-12-05: Google sign-in live; styles layout settled

**Done**
- Alausa tested **Google sign-in** locally and it works. All three sign-in methods now work in dev.
- Moved `globals.scss` into `apps/web/styles/`, next to `variables.scss` and `mixin.scss`.

**Decisions**
- **Keep `.module.scss`** for page/component styles (Alausa agreed). Scoped class names stop `.title`/`.button` in different pages from clashing, and the same SCSS features still work. Plain global `.scss` would have needed BEM prefixes on every class.
- Layout rule: app-wide styles go in `styles/`; each page/component keeps its own `.module.scss` beside it.

**Next step**
- Hardening items 1–2 (breached-password check, DB-backed rate limit), then the "Add website" flow.

### 2026-12-05: Switched styling from CSS to SCSS

**Decisions**
- Alausa chose **Sass/SCSS** over plain CSS, using their own breakpoint map and mixins.
- Theme colours stay as CSS custom properties (`--accent` etc.), so dark mode still switches at runtime. Sass is for structure: nesting, mixins and breakpoints.

**Done**
- Installed `sass` (dev dependency of `apps/web`).
- `apps/web/styles/variables.scss` holds the `$breakpoints` map (xs 360 → xxxl 2000).
- `apps/web/styles/mixin.scss` holds `respond($bp)` (max-width, desktop-first) and `lgrespond($bp)` (min-width, mobile-first). These use `map.get` instead of the deprecated global `map-get`, so Dart Sass shows no warnings.
- `next.config.mjs` uses `sassOptions.loadPaths` → `styles/`, so any file can write `@use "mixin" as *;` without relative paths.
- Converted `globals`, `page`, `auth` and `dashboard` styles to `.scss` with nesting (git history kept via `git mv`).
- First uses of the mixin, all at `respond(sm)` (≤ 480px): tighter landing padding, sign-in card top-aligned on phones, dashboard header stacks.
- Build, lint and tests pass, and the compiled CSS contains the 480px media queries.

**Suggestions**
- Choose one direction per component (`respond` or `lgrespond`) so overrides don't fight each other.
- `lg` (1024) and `lgl` (1025) are 1px apart, intended as a max/min pair. Use `respond(lg)` together with `lgrespond(lgl)` so the two never overlap.

### 2026-12-05: GitHub sign-in live (dev)

**Done**
- Alausa created **two GitHub OAuth apps (dev and prod)** and tested GitHub sign-in locally with the dev app. It works.
- Security review of the auth setup against the installed Better Auth 1.7.29 (the latest release):
  - ✅ OAuth `state` + PKCE.
  - ✅ scrypt password hashing (10–128 chars).
  - ✅ httpOnly / SameSite=Lax / Secure-in-prod cookies.
  - ✅ Origin check against cross-site request forgery.
  - ✅ Linking a social login to an *unverified* email/password account is refused (`requireLocalEmailVerified` defaults to true), which blocks account pre-hijacking.

**Decisions**
- One OAuth app per environment. Dev keys live in local `.env`; prod keys live only in the hosting provider's env settings. The prod callback is `https://<domain>/api/auth/callback/github`, with `BETTER_AUTH_URL` set to the domain.

**Suggestions**
- **Expected behaviour:** someone who signed up with email/password can't sign in with Google/GitHub using the same email until email verification exists. This is intentional.
- **Hardening still to do:**
  1. Add the `haveIBeenPwned` plugin to reject known-breached passwords (NIST 800-63B).
  2. Store the rate limit in the database instead of per-instance memory (memory storage is weak on serverless).
  3. Email verification + password reset (needs Resend).
  4. 2FA/passkeys after V1.
- Publish the Google consent screen before launch. Until then only listed test users can sign in.
- `.env` line 5 has a space before `=`. It works, but removing it is safer.

**Next step**
- Confirm Google sign-in works, then the "Add website" flow (or hardening items 1–2 first, at Alausa's choice).

### 2026-12-05: Phase 1 started (auth + data model)

**Decisions**
- **Better Auth** confirmed. Sign-in methods: **email/password, GitHub and Google** (Alausa: "why not all three?"). Each social provider switches on automatically once its keys are in `.env`, and the sign-in page only shows buttons for configured providers.
- Minimum password length 10. Account linking is on only for GitHub/Google (both verify emails).
- Every new user gets a **personal workspace** automatically, so the first-run path is sign up → add website.
- Migrations use a **direct** (non-pooled) Neon connection, derived automatically from `DATABASE_URL` by removing `-pooler` (or set `DIRECT_URL`). Pooled connections can break migrations.

**Done**
- Prisma schema plus first migration `init_auth_workspaces`, applied to Neon:
  - Auth tables: `user`, `session`, `account`, `verification` (Better Auth's core schema).
  - `workspace`, `membership` (role `owner`/`member`).
  - `website`: domain, timezone, `identifiedMode`, `allowedHostnames`, `keepQueryParams`, `retentionDays`.
  - `environment` (one `production` and one `development` per website).
  - `site_key`: several keys per environment, with `revokedAt` for rotation.
- `apps/web`:
  - `lib/auth.js` (server config), `lib/auth-client.js` (React client), `lib/session.js` (`getSession` / `requireSession`).
  - `app/api/auth/[...all]` route handler.
  - `/sign-in` and `/sign-up` pages (one shared form), plus a simple landing page in place of the starter page.
  - `/dashboard`: lists your workspaces, with sign-out. The session is read inside `<Suspense>`, as Next 16 Cache Components requires, so the page is partially prerendered.
  - `proxy.js` (Next 16's new name for middleware) sends visitors without a session cookie to `/sign-in` with a real 307.
- `.env.example` documents every variable. `BETTER_AUTH_SECRET` was generated into your local `.env`.
- **Verified end-to-end** against Neon:
  - Sign-up works and creates the workspace automatically.
  - Session lookup, sign-out and sign-in work.
  - Too-short passwords and wrong passwords are rejected.
  - `/dashboard` returns 307 when signed out, 200 when signed in, and falls back to sign-in for a bogus cookie.
  - Test data deleted afterwards. Build, lint and tests all pass.

**Gotcha caught**
- An early version of the proxy also redirected signed-in users away from `/sign-in`. With an expired cookie, that would loop between the two pages forever. The proxy now only guards `/dashboard`, and real session validation stays on the server.

**Suggestions**
- **GitHub OAuth app** (github.com/settings/developers → New OAuth App):
  - Homepage: `http://localhost:3000`
  - Callback: `http://localhost:3000/api/auth/callback/github`
- **Google** (console.cloud.google.com → Credentials → OAuth client ID → Web application):
  - Redirect URI: `http://localhost:3000/api/auth/callback/google`
- Create separate OAuth apps for production later, because the callback URLs differ.
- Before launch, add email verification and password reset. Both need an email provider; Resend has a free tier. I'll add this to Phase 7.

**Next step**
- "Add website" flow: form (name + domain + timezone) → creates the website with production and development environments and a `pk_live_` / `pk_test_` key for each.

### 2026-12-05: "How we count" written, Phase 0 complete

**Decisions**
- Alausa approved the event schema limits and gave Claude creative control over them, so the schema is now v1.
- Every dashboard metric now has a written definition in [`docs/how-we-count.md`](../docs/how-we-count.md). Key choices:
  - **Visitor (cookieless):** `sha256(daily_salt + website_id + ip + user_agent)`. Salts are deleted after 48h and IPs are never stored. Visitors therefore can't be deduplicated across days, and the doc says so openly.
  - **Session:** a gap of more than 30 minutes ends it. In cookieless mode it also ends at midnight UTC. A session belongs to the period in which it started.
  - **Session duration:** last event minus first event. Single-event sessions count as 0s (no heartbeat in V1), and averages include them.
  - **Bounce:** exactly 1 page view and no custom events.
  - **Sources:** `utm_source` → `ref`/`source` → external referrer hostname → "Direct / None", taken from the session's first page view.
  - **Privacy at ingestion:** query strings stripped by default (after extracting UTMs). Only the referrer hostname, country, and browser/OS name + major version are kept. No raw user-agent, IP or city.
  - **Devices:** classified by screen width (< 576 mobile, < 992 tablet, else desktop).
  - **Server receive time is authoritative.** Reports group days by the website's timezone setting.

**Suggestions**
- Publish this page on the marketing site and in the docs later. It's a trust feature competitors rarely offer.
- Revisit "time on page" after V1. A small engagement ping when a tab is hidden would give real durations for single-page sessions.

**Next step: Phase 1 (accounts, workspaces, websites)**
- Choose an auth library. Recommendation: **Better Auth**. It's open source, works with Prisma and Postgres out of the box, supports email/password plus GitHub/Google sign-in, and keeps the self-hosted option simple. Auth.js is now in maintenance mode under the Better Auth team.
- Then add the first Prisma models and the first migration: User/Session/Account (from the auth library), Workspace, Membership, Website, Environment, SiteKey.

### 2026-12-05: GitHub, Neon & Prisma connected

**Decisions**
- **Prisma it is.** It's in the spec, and it's the right fit for the dashboard: models, relations, migrations and Prisma Studio. One caveat for later: the ingestion Worker's hot path may use raw batched SQL through the Neon driver rather than Prisma. Every millisecond and kilobyte counts there.
- **Prisma 7** with the new `prisma-client` generator and the official `@prisma/adapter-neon` driver adapter.
- One shared `.env` at the repo root, used by every app and package.

**Done**
- Renamed the branch `master` → `main`, added the GitHub remote `AKOI2000/webMe` and pushed the first commit.
- Created `packages/db` (`@repo/db`):
  - `prisma/schema.prisma` (no models yet) and `prisma.config.mjs` (reads the root `.env`).
  - `src/index.js` exports `prisma`, which is created lazily on first use, so `next build` doesn't need a database. One client is reused across dev hot reloads.
  - Scripts: `npm run db:check -w @repo/db` (connection test), `db:migrate`, `db:deploy`, `db:studio`, `generate`. A `postinstall` runs `prisma generate` automatically.
  - Generated client goes to `packages/db/generated/` (gitignored).
- `apps/web/next.config.mjs` now loads the root `.env`. Next only reads `.env` files inside `apps/web` by default. Real environment variables, such as ones set on a hosting platform, still take priority.
- **Verified:** `db:check` connects to Neon (PostgreSQL 18.7). A temporary Next.js API route ran a query through `@repo/db` and returned `[{"ok":1}]` (route removed afterwards). Build, lint and tests all pass.

**Notes / gotchas**
- Prisma 7 generates its client as `.ts` files even in a JS project. That's fine: you never edit them, Next.js compiles them, and Node 22 runs them natively. All the code *we* write stays plain JS.
- `npm audit` reports 3 "high" issues in `effect`, which the Prisma CLI's config loader depends on. The CLI is a dev-only tool and never ships to users. The suggested `audit fix --force` would downgrade to Prisma 6, so ignore it and update when Prisma releases a fix.

**Suggestions**
- In Neon, use the **pooled** connection string (host contains `-pooler`) for the app. When we start running migrations, add a second **direct** URL for them.
- Create a separate Neon **branch** for development, so experiments never touch production data. Neon branches are free and instant.

**Next step**
- Write the "How we count" definitions, then start Phase 1: pick an auth library and add the first models (User, Workspace, Website, Environment, SiteKey).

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
