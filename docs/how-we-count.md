# How we count

This page defines every number the dashboard shows. If a metric isn't defined here, we don't show it.
The goal is that a developer can predict our numbers and trust them.

> Status: v1 draft (2026-12-05). These definitions drive the event schema, the database tables and the reports.
> Changing one later means re-processing data, so changes are made deliberately and recorded here.

---

## Ground rules

- **Server time is the truth.** Every event is stamped with the time our ingestion endpoint received it (UTC). The client's `timestamp` is used only to order events inside one batch, and only if it's within 24h of the server time.
- **Times are stored in UTC.** Reports group days by the **website's timezone** (a website setting, default UTC). Stats are kept per UTC hour, so for the few timezones that are offset by a half or quarter hour (India, Nepal, parts of Australia and Canada…), a day's edges are rounded to the nearest hour.
- **Environments are never mixed.** Production and development data are stored and reported separately.
- **Excluded from every report:**
  - Events flagged `debug: true`. They appear only in the live debug view.
  - Known bots and crawlers, detected by user-agent and other bot signals.
  - Events from hostnames not on the website's allow-list (when an allow-list is set).
  - Events that fail validation. These are counted in the ingestion error log, never in reports.
- **Closed periods are stable.** Every 10 minutes (when new events have arrived since the last time, and at least every 6 hours) the last 26 hours are rebuilt from raw events (26 hours covers every session that could still be going on). Older hours are closed: their numbers don't change unless we deliberately re-process, and a re-process produces the same result from the same raw events.
- **How fresh the numbers are.** Totals, the chart and the breakdowns come from those rebuilds, so they can be up to 10 minutes behind; the Reports page says "Up to date" when nothing new has arrived since the last rebuild, otherwise when they were last updated, and refreshes itself after the next rebuild. "Right now", the Events page and the Debug page read raw events and are current within seconds. Running locally there's no scheduled rebuild: use **Rebuild now** on the Reports page (`npm run dev`, or `next start` with `ALLOW_MANUAL_REBUILD=true`) or `npm run rollup -w @whoslooking/db`.

---

## Visitors

A **visitor** is an anonymous identifier for "probably the same browser on the same website on the same day".

### Default: cookieless mode

```
visitor_id = sha256(daily_salt + website_id + ip_address + user_agent)   (truncated)
```

- `daily_salt` is a random secret generated every day (UTC) and **deleted after 48 hours**. Once it's gone, nobody (including us) can link a visitor ID back to an IP address, or link a visitor across days.
- The IP address is used only in memory to compute the hash. It is **never stored**.
- Because `website_id` is part of the hash, the same person gets unrelated IDs on different websites. No cross-site profiles.

**Consequences (stated honestly):**
- The same person visiting on Monday and Tuesday counts as **2 visitors** for that two-day range. Visitor counts across multi-day ranges are therefore upper bounds.
- Two people behind the same network with an identical browser on the same day may count as 1 visitor. This is rare in practice.
- Changing networks (e.g. Wi-Fi to mobile data) mid-day creates a new visitor.

### Optional: identified mode

A website can opt in to identified mode (website setting). The SDK can then send a `visitor_id` (for example a first-party cookie value or the site's own user ID). Visitors are then deduplicated across days. The site owner is responsible for getting consent where the law requires it.

### Optional: asking for consent

A website can ask visitors before counting them (`data-consent="banner"` for the built-in banner, or `data-consent="required"` with its own). Until the visitor chooses Allow, the script sends nothing at all: no page views, no events. Declining drops anything not yet sent.

The answer is stored in the visitor's own browser, in `localStorage.whoslooking_consent`, holding only `"granted"` or `"denied"`. It's a preference, not an identifier: it's never sent to us, and it's the same value for every visitor who gave the same answer. Visitors with Do Not Track or Global Privacy Control on are never asked and never counted.

**Consequence:** with consent on, reports count only visitors who said yes, so numbers are lower than the site's real traffic.

### Unique visitors (metric)
The number of distinct `visitor_id`s with at least one counted event in the selected period. In practice: distinct visitors among the sessions that **started** in the period (a session belongs to the period it started in).

In cookieless mode the visitor ID changes every day, so over a multi-day range someone who visits on three days counts as three visitors. Identified mode counts them once.

---

## Sessions

A **session** is a run of events from the same visitor, on the same website and environment, with **no gap longer than 30 minutes** between consecutive events.

- A new session starts when a visitor's previous event was more than 30 minutes ago.
- In cookieless mode a session also ends at **midnight UTC**, because the visitor ID changes then. In identified mode sessions continue across midnight.
- A session belongs to the time period in which it **started**.
- Events that arrive together (one batch) are put in order by the visitor's clock, so the entry and exit pages are right.
- A session with only custom events (no page view) has no entry or exit page, and takes its source from its first event.
- Identified mode only: if one session goes on for more than about a day without a 30-minute break, events after its first day are not added to it.

### Session duration
`last event time − first event time`

- A session with only one event has a duration of **0 seconds**. V1 has no "time on page" heartbeat, so we can't know how long someone read a single page. We'd rather show an honest 0 than invent a number.
- **Average session duration** = total duration of all sessions ÷ number of sessions, **including** 0-second sessions.

### Bounce
A session is a **bounce** when it has **exactly one page view and no custom events**.

**Bounce rate** = bounced sessions ÷ total sessions.

### Views per session
Total page views ÷ total sessions.

---

## Page views

A **page view** is one `pageview` event. The SDK sends one:
- on initial page load,
- on every client-side route change in single-page apps (History API), **only if the path actually changed** (re-pushing the same URL doesn't count),
- on reload (a reload is a new page view).

### URL normalisation (applied at ingestion)
- Hostname is lower-cased. The URL fragment (`#...`) is removed.
- Trailing slash removed, except for the root path `/`.
- **Query strings are removed by default.** They often contain tokens, emails or search terms. Campaign parameters (`utm_*`, `ref`) are extracted first (see Sources). A website setting can allow-list specific query parameters to keep.

### Top pages
Pages ranked by page views. Each row also shows unique visitors for that page.

- **Entry page:** the first page view of a session.
- **Exit page:** the last page view of a session.

---

## Sources (traffic acquisition)

Each session gets **one** source, taken from its first page view, using the first rule that matches:

1. `utm_source` query parameter, if present.
2. `ref` or `source` query parameter, if present.
3. The referrer's hostname (`www.` removed), if the referrer is a **different** website. Known hosts are grouped under friendly names (e.g. `google.com`, `google.co.uk` → **Google**; also Bing, DuckDuckGo, Facebook, X (Twitter), LinkedIn, Reddit, YouTube, Hacker News, GitHub, ChatGPT, Claude, Perplexity and others). The list is the `whoslooking_source_name` function in the database.
4. Otherwise **Direct / None**. This covers no referrer, typed URLs, bookmarks, and referrers stripped by the browser.

- A referrer from the same website (internal navigation) never sets the source.
- `utm_medium` and `utm_campaign` are stored with the session for campaign reports. `utm_content` and `utm_term` stay on the raw events.
- Only the referrer **hostname** is kept for reporting. The full referrer URL is not stored.

---

## Location

- **Country** comes from Cloudflare's edge (`CF-IPCountry`), based on the request IP at ingestion time. The IP itself isn't stored.
- V1 reports **country only**. No city or region, to keep collection minimal.
- Unknown or anonymised locations (Tor, some VPNs) are shown as **Unknown**.

---

## Devices, browsers, operating systems

- **Browser** and **OS** are parsed from the user-agent at ingestion and stored as name + major version (e.g. `Chrome 142`, `iOS 19`). The raw user-agent string is **not stored**.
- **Device type** comes from the reported screen width (`screen_width`):
  - Mobile: < 576px
  - Tablet: 576–991px
  - Desktop: ≥ 992px
  - Unknown: not reported

---

## Custom events

- A custom event is any `type: "custom"` event with a `name` (for example `signup_clicked`).
- **Event count:** the number of times the event was received.
- **Unique visitors:** distinct visitors who triggered it.
- **Properties:** flat key → value pairs (string, number, boolean), shown as breakdowns in the event explorer.
- A custom event makes its session **not a bounce**.

---

## Real-time

**Current visitors** = distinct visitors with at least one counted event in the **last 5 minutes**. Next to it, the pages viewed in the **last 30 minutes**. This view reads recent raw events directly, so it may briefly differ from hourly totals until aggregation catches up.

## Comparisons and the current period

- Each headline number is compared with the period just before, of the same length. A range that runs to now (today, the last 7 days…) is compared with the same elapsed time: today until 14:00 against yesterday until 14:00.
- Bounce rate changes are shown in percentage points; other metrics in percent.
- On the chart, the hour or day that is still in progress is drawn faded and labelled "so far".

## Debugging: what developers can see

- **Debug events** (`data-debug` / `debug: true`) are stored like any other event but never counted. The website's Debug page lists the last 24 hours of them as they arrive.
- **Turned away:** when the ingestion endpoint refuses events it can tie to a website (domain not allowed, revoked key, invalid event, filtered as a bot, rate limited), it adds them to an hourly count with the reason, the hostname or the first validation error, and the message it sent back. Nothing about the visitor is kept: no IP, no user agent, no page beyond the hostname. Counts are deleted after 30 days. Events with an unknown key belong to no website and aren't recorded.
- **Rate limits:** the ingestion endpoint accepts up to 600 requests a minute from one IP address and 6,000 a minute for one site key (a request carries up to 50 events), and up to 5 site keys per request. Past that it answers 429 for a minute. Real sites stay far below; these stop floods, not traffic.
- **Event properties** in the event explorer come from raw events, so they're available for the website's retention period.

## Retention: what's kept, and for how long

- **Raw events** (one row per page view or custom event, with its page, referrer host, campaign, country, browser and properties) are kept for the website's retention period: **30 days** on the free plan, plus one day so a "last 30 days" report never loses its first day to timezones. A daily job deletes older ones.
- **Aggregates** (visits and hourly counts) are kept as long as the website exists. They're what reports, charts and the stats API read, so long date ranges keep working after the raw events are gone. They contain counts and daily visitor hashes; the salt behind those hashes is deleted after 48 hours, so they can't be linked back to anyone.
- **What needs raw events:** the event explorer's property breakdowns, the Events list, the Debug page and Right now. For dates older than the retention period these show nothing, while Reports still do.
- **Salts:** deleted after 48 hours. **Turned-away counts:** 30 days.
- Deleting a website deletes all of it at once: raw events, aggregates, keys and settings.
- **Deleting collected data** (a website's Settings page) removes raw events, visits, hourly counts and turned-away counts for development, production or both, while the website, its keys and settings stay and tracking carries on. Events already counted toward this month's usage stay counted.
- **Deleting your account** (Account page) deletes you and every workspace only you belong to, with all their websites and data. If you own a workspace other people use, you're asked to remove them first.

## Usage limits

- Each workspace can store **50,000 events a month** on the free plan (UTC months), across all its websites and both environments, debug events included: they're stored like any other.
- Events are counted as they're stored, in the same database transaction, so the count is exact.
- From **80%**, every dashboard page shows a warning. At **100%**, the ingestion endpoint refuses new events for that workspace until the 1st of the next month (403 `usage_limit_reached`), and the Debug page lists them as "Monthly limit reached". The Worker checks usage at most once a minute, so a workspace can go slightly past its limit.
- **Emails:** the workspace's owners get one email when it passes 80% and one when it reaches the limit, at most once each per month (checked every 10 minutes).
- Websites: up to 5 per workspace.

## Accounts and email

- **Confirming your email:** sign-up sends a link (valid 24 hours). Until it's used you can sign in and look around, but not add a website: that keeps throwaway accounts from creating sites to send events to. A banner offers "Resend email". GitHub and Google accounts arrive confirmed.
- **Forgotten password:** "Forgot password?" on the sign-in page emails a link that works once, for 1 hour. The answer is the same whether or not an account exists, so the form can't be used to find out who has one. Choosing a new password signs out every device and emails a "password changed" notice.
- **Limits:** 3 reset or confirmation emails per 5 minutes from one network.
- Emails are sent through Resend. Without `RESEND_API_KEY` (local development) they're printed in the server's terminal instead.
