import { Suspense } from "react";
import { notFound } from "next/navigation";
import { requireSession } from "@/lib/session";
import { getWebsiteForUser } from "@/lib/websites";
import { listApiKeys, MAX_KEYS_PER_WEBSITE } from "@/lib/api-keys";
import { RATE_LIMIT } from "@/lib/api";
import { appUrl } from "@/lib/install";
import WebsiteHeader from "../WebsiteHeader";
import CopyButton from "../CopyButton";
import ApiKeys from "./ApiKeys";
import site from "../../websites.module.scss";
import styles from "./api.module.scss";

export const metadata = { title: "API" };

const ENDPOINTS = [
  ["/stats", "Visitors, visits, page views, bounce rate and visit length, with the period before."],
  ["/timeseries", "The same numbers per hour or day, for charts."],
  ["/breakdown/<dimension>", "Top pages, entry-pages, exit-pages, sources, utm-mediums, utm-campaigns, countries, devices, browsers, operating-systems or events."],
  ["/realtime", "Visitors in the last 5 minutes and pages viewed in the last 30."],
  ["/events", "Custom events in the range, with counts and unique visitors."],
  ["/events/<name>/properties", "One custom event's property values."],
];

const PARAMETERS = [
  ["range", "today, yesterday, 7d (default) or 30d. Days follow the website's timezone."],
  ["from, to", "A custom range instead, as YYYY-MM-DD, both inclusive, up to 366 days."],
  ["env", "production (default) or development."],
  ["limit", "Breakdowns and realtime: rows to return, 1 to 100 (default 10)."],
  ["interval", "Timeseries: hour or day (default: hour for one or two days, day otherwise)."],
];

export default function ApiPage({ params }) {
  return (
    <main className={site.page}>
      <Suspense fallback={<div className={site.skeletonBlock} aria-busy="true" aria-label="Loading API keys" />}>
        <ApiContent params={params} />
      </Suspense>
    </main>
  );
}

async function ApiContent({ params }) {
  const [{ id }, { user }] = await Promise.all([params, requireSession()]);
  const website = await getWebsiteForUser(user.id, id);
  if (!website) notFound();
  const keys = await listApiKeys(user.id, website.id);
  const when = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: website.timezone });
  const base = `${appUrl()}/api/v1`;

  const curl = `curl "${base}/stats?range=7d" \\
  -H "Authorization: Bearer $WHOSLOOKING_API_KEY"`;
  const next = `// app/stats/page.js: a server component, so the key never reaches the browser.
export default async function Stats() {
  const res = await fetch("${base}/stats?range=7d", {
    headers: { Authorization: \`Bearer \${process.env.WHOSLOOKING_API_KEY}\` },
    next: { revalidate: 600 }, // reports update every 10 minutes
  });
  if (!res.ok) throw new Error((await res.json()).message);
  const { results } = await res.json();
  return <p>{results.visitors} visitors in the last 7 days</p>;
}`;
  const answer = `{
  "website": { "id": "${website.id}", "domain": "${website.domain}", "timezone": "${website.timezone}" },
  "environment": "production",
  "range": { "preset": "7d", "from": "2026-11-30", "to": "2026-12-06", "timezone": "${website.timezone}" },
  "results": { "visitors": 1204, "visits": 1530, "pageviews": 4210, "bounceRate": 0.4182, "visitDuration": 74 },
  "previous": { "from": "…", "to": "…", "results": { "visitors": 1012, … } },
  "updatedAt": "2026-12-06T14:30:02.118Z"
}`;

  return (
    <>
      <WebsiteHeader website={website} current="api" />

      <section className={site.section} aria-labelledby="keys-heading">
        <div className={site.sectionHead}>
          <h2 id="keys-heading" className={site.sectionTitle}>API keys</h2>
          <p className={site.hint}>
            Secret keys read this website&apos;s reports from your own app. Use them on your server only: the API refuses requests from browsers.
          </p>
        </div>
        <ApiKeys
          websiteId={website.id}
          max={MAX_KEYS_PER_WEBSITE}
          keys={keys.map((k) => ({ id: k.id, name: k.name, start: k.start, created: when.format(k.createdAt), lastUsed: k.lastUsedAt ? when.format(k.lastUsedAt) : null }))}
        />
      </section>

      <section className={site.section} aria-labelledby="docs-heading">
        <div className={site.sectionHead}>
          <h2 id="docs-heading" className={site.sectionTitle}>Using the API</h2>
          <p className={site.hint}>
            Every request is a GET to <code className={site.codeWord}>{base}</code> with your key in the Authorization header. The key picks the website.
          </p>
        </div>

        <CodeBlock file="Terminal" code={curl} label="Copy curl example" />
        <CodeBlock file="Next.js" code={next} label="Copy Next.js example" />

        <div className={styles.reference}>
          <div className={styles.refBlock}>
            <h3 className={styles.refTitle}>Endpoints</h3>
            <dl className={styles.defs}>
              {ENDPOINTS.map(([path, what]) => (
                <div key={path} className={styles.def}>
                  <dt><code>{path}</code></dt>
                  <dd>{what}</dd>
                </div>
              ))}
            </dl>
          </div>
          <div className={styles.refBlock}>
            <h3 className={styles.refTitle}>Parameters</h3>
            <dl className={styles.defs}>
              {PARAMETERS.map(([name, what]) => (
                <div key={name} className={styles.def}>
                  <dt><code>{name}</code></dt>
                  <dd>{what}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>

        <CodeBlock file="An answer from /stats" code={answer} label="Copy example answer" />

        <div className={styles.refBlock}>
          <h3 className={styles.refTitle}>Good to know</h3>
          <ul className={styles.notes}>
            <li>Numbers match the dashboard and update every 10 minutes; <code className={site.codeWord}>updatedAt</code> says when. Realtime and events are live.</li>
            <li><code className={site.codeWord}>bounceRate</code> is a fraction (0.42 is 42%); <code className={site.codeWord}>visitDuration</code> is in seconds. Both are null when there were no visits.</li>
            <li>Each key can make {RATE_LIMIT} requests a minute. The X-RateLimit headers show what&apos;s left; past the limit you get 429 and Retry-After. Caching on your side keeps you well under it.</li>
            <li>Errors come as <code className={site.codeWord}>{`{ "error": "invalid_key", "message": "…" }`}</code> with a 400, 401, 403, 404 or 429 status. The message says what to fix.</li>
          </ul>
        </div>
      </section>
    </>
  );
}

function CodeBlock({ file, code, label }) {
  return (
    <div className={`${site.install} ${site.codePanel}`}>
      <div className={site.codeHead}>
        <span className={site.codeFile}>{file}</span>
        <CopyButton value={code} label={label} />
      </div>
      <pre className={site.code}>
        <code>{code}</code>
      </pre>
    </div>
  );
}
