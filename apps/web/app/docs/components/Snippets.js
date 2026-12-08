import { appUrl, ingestUrl } from "@/lib/install";
import CodeBlock from "./CodeBlock";
import styles from "../prose.module.scss";

// Snippets that need this deployment's real addresses (INGEST_URL, BETTER_AUTH_URL),
// so readers copy something that works. Keys stay placeholders: each website has its own.

const LIVE = "pk_live_YOUR_KEY";

/** The script tag, with optional extra attributes, e.g. extra='data-consent="banner"'. */
export function ScriptTag({ extra = "", siteKey = LIVE }) {
  const attrs = extra ? ` ${extra}` : "";
  return <CodeBlock wrap lang="html" title="In the <head> of every page" code={`<script defer src="${ingestUrl()}/t.js" data-key="${siteKey}"${attrs}></script>`} />;
}

export function NextLayout() {
  return (
    <CodeBlock
      lang="jsx"
      title="app/layout.js"
      code={`import Script from "next/script";

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>
        {children}
        <Script src="${ingestUrl()}/t.js" data-key="${LIVE}" strategy="afterInteractive" />
      </body>
    </html>
  );
}`}
    />
  );
}

export function NextPagesApp() {
  return (
    <CodeBlock
      lang="jsx"
      title="pages/_app.js"
      code={`import Script from "next/script";

export default function App({ Component, pageProps }) {
  return (
    <>
      <Component {...pageProps} />
      <Script src="${ingestUrl()}/t.js" data-key="${LIVE}" strategy="afterInteractive" />
    </>
  );
}`}
    />
  );
}

export function NextEnvScript() {
  return <CodeBlock wrap lang="jsx" code={`<Script src="${ingestUrl()}/t.js" data-key={process.env.NEXT_PUBLIC_WHOSLOOKING_KEY} strategy="afterInteractive" />`} />;
}

export function NpmInit({ extra = "" }) {
  return (
    <CodeBlock
      lang="js"
      title="Once, when your app starts"
      code={`import { init, track } from "@whoslooking/sdk";

init({
  key: "${LIVE}",
  endpoint: "${ingestUrl()}/e",${extra ? `\n  ${extra}` : ""}
});`}
    />
  );
}

/**
 * Any snippet that needs the script's address: write INGEST_URL in `code` and
 * it's replaced with this deployment's address.
 */
export function IngestCode({ code, lang, title, wrap }) {
  return <CodeBlock lang={lang} title={title} wrap={wrap} code={code.replaceAll("INGEST_URL", ingestUrl())} />;
}

/** The stats API's base address, as inline code. */
export function ApiBase() {
  return <code className={styles.code}>{`${appUrl()}/api/v1`}</code>;
}

export function CurlStats() {
  return (
    <CodeBlock
      lang="bash"
      code={`curl "${appUrl()}/api/v1/stats?range=7d" \\
  -H "Authorization: Bearer $WHOSLOOKING_API_KEY"`}
    />
  );
}

export function NextStats() {
  return (
    <CodeBlock
      lang="jsx"
      title="app/stats/page.js"
      code={`// A server component, so the key never reaches the browser.
export default async function Stats() {
  const res = await fetch("${appUrl()}/api/v1/stats?range=7d", {
    headers: { Authorization: \`Bearer \${process.env.WHOSLOOKING_API_KEY}\` },
    next: { revalidate: 600 }, // the numbers change at most every 10 minutes
  });
  if (!res.ok) throw new Error((await res.json()).message);
  const { results } = await res.json();
  return <p>{results.visitors} visitors in the last 7 days</p>;
}`}
    />
  );
}
