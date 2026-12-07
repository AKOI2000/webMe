# whosLooking: Developer-first Website Analytics Platform

## 1. Product vision

Build a serious, developer-focused website analytics platform that
provides a useful free alternative to products such as PostHog for core
website analytics.

The product should help developers understand how people use their
websites without forcing them into expensive analytics tools or invasive
tracking practices.

The ambition is a production-minded V1 with a focused scope, not a
feature-for-feature PostHog clone.

## 2. Intended users

-   Frontend and full-stack developers
-   Indie hackers and solo builders
-   Small product teams
-   Developers managing multiple websites or environments

## 3. Product principles

### Flexible privacy with privacy-preserving defaults

Privacy should be a core design principle without making useful
analytics impossible.

-   Avoid collecting raw IP addresses or using browser fingerprinting.
-   Do not sell visitor data or create cross-site visitor profiles.
-   Do not silently collect sensitive information.
-   Make visitor identification and additional event properties optional
    and explicit.
-   Give website owners controls over identifiers, data retention,
    consent behaviour, and collection detail.
-   Support anonymous or cookieless analytics where practical.

The platform should make responsible tracking straightforward while
allowing developers to choose more detailed tracking when appropriate
and properly consented to.

## 4. V1 scope

### Accounts and workspaces

-   Registration and sign-in
-   Workspaces
-   Multiple websites/projects per workspace
-   Website settings and tracking configuration
-   Separate environments, such as production and development

### Core website analytics

-   Visitors and sessions
-   Page views
-   Top pages
-   Traffic sources and referrers
-   Countries or broad geographic reporting
-   Devices, browsers, and operating systems
-   Date-range filtering
-   Real-time activity
-   Session duration and bounce-related metrics, with clearly defined
    calculations

### Event tracking

-   Lightweight JavaScript tracking SDK
-   Automatic collection of essential page-view information
-   Custom event tracking
-   Event explorer and event properties
-   Test/debug mode to verify incoming events
-   Clear installation instructions and setup status

### Developer experience

-   Straightforward installation
-   Clear SDK documentation
-   Simple API for custom events
-   Environment separation
-   Useful error and ingestion feedback
-   Reliable event processing and reporting

### Operator (admin) dashboard

For whoever runs the hosted service (not customers). While the service runs
on free infrastructure tiers, the operator needs to see who is using it, how
much, and how close the platform is to its provider limits, without opening
the database console.

-   **Access:** only accounts whose email is listed in `ADMIN_EMAILS`
    (server environment, never in code) and confirmed. Everyone else gets a
    plain 404, so the page's existence isn't revealed.
-   **Overview:** users (total, new this week, confirmed), workspaces,
    websites, events this month and today, and capacity against the free
    tiers: today's page views vs. the free queue budget (~3,300/day),
    this month's events, database storage vs. 1 GB. Links to the Cloudflare
    and Neon usage pages for numbers only they have (compute hours, queue
    operations).
-   **Users:** search by name or email; joined, confirmed, sign-in methods,
    workspaces, events this month.
-   **Workspaces:** owner, members, websites, usage vs. limit. The operator
    can change a workspace's monthly limit (raise it for a trusted user, or set
    it to 0 to pause ingestion for abuse).
-   **Websites:** domain, workspace, last event received, events in the last
    30 days, events turned away in the last 24 hours (signals misconfigured
    installs and abuse).
-   **Accountability:** every operator change (e.g. a limit) is recorded with
    who, what, before/after and when.
-   **Later:** suspend/ban accounts, sign in as a user for support,
    Cloudflare/Neon usage pulled in through their APIs, plan changes once
    billing exists.

## 5. Proposed technical direction

The current preferred direction is:

-   **Application:** Next.js
-   **Edge infrastructure:** Cloudflare Workers
-   **Database:** PostgreSQL on Neon
-   **ORM:** Prisma
-   **Tracking:** Small JavaScript SDK sending events to an ingestion
    endpoint
-   **Processing:** Separate ingestion path from the dashboard
    application
-   **Reporting:** Aggregated data for dashboard queries instead of
    repeatedly scanning all raw events

Event ingestion should be separated from dashboard/reporting workloads
so analytics traffic does not make the product interface unreliable.

## 6. Free usage model

The product is intended to be free to start with. A possible initial
allowance discussed:

-   Up to 5 websites
-   Up to 50,000 events per month (lowered from 100,000 while running on free Cloudflare and Neon tiers)
-   30-day event retention

These are working limits, not final promises. Validate them against
actual infrastructure costs, provider limits, and abuse risks before
launch.

The longer-term direction may support both:

1.  A hosted version users can sign up for.
2.  An open-source, self-hosted option for developers who want to run
    their own instance.

## 7. Out of scope for V1

Defer the following until the core analytics pipeline is dependable:

-   Session recordings
-   Heatmaps
-   AI-generated reports
-   Complex funnels and cohorts
-   Advanced permissions and team management
-   Billing and complicated subscription plans
-   Broad public API
-   Advanced behavioural tooling

## 8. V1 success criteria

A developer should be able to:

1.  Create an account and website project.
2.  Install the tracking snippet or SDK.
3.  Send a test event and confirm it arrived.
4.  See accurate page views, visitors, sessions, sources, and device
    information.
5.  Track a custom event.
6.  Filter reports by date and environment.
7.  Trust that the numbers are consistent and that the platform behaves
    predictably.

**The priority is trustworthy data and a good developer experience, not
a large feature count.**

## 9. Open decisions

-   Product name and positioning
-   Final event limits and retention
-   Exact event schema
-   Anonymous visitor and session definition
-   SDK delivery and versioning strategy
-   Data deletion and retention implementation
-   Hosted versus self-hosted release sequence

## 10. Build priority

Start with the smallest complete analytics journey:

1.  Create a website project.
2.  Install the SDK.
3.  Ingest and validate events.
4.  Store events reliably.
5.  Aggregate core metrics.
6.  Display accurate reports.
7.  Add custom events and developer debugging tools.

Do not expand the dashboard before the event pipeline is correct.
