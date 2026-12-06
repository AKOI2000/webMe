"use client";

import { useId, useState } from "react";
import { Code2, FlaskConical, Globe, LaptopMinimal, ShieldCheck } from "lucide-react";
import CopyButton from "./CopyButton";
import styles from "../websites.module.scss";

const PLATFORMS = [
  { id: "html", label: "HTML" },
  { id: "next", label: "Next.js" },
];

function snippets(ingestUrl, key, consent) {
  const src = `${ingestUrl}/t.js`;
  const extra = consent ? ` data-consent="banner"` : "";
  return {
    html: {
      file: "In the <head> of every page",
      code: `<script defer src="${src}" data-key="${key}"${extra}></script>`,
    },
    next: {
      file: "app/layout.js",
      code: `import Script from "next/script";

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>
        {children}
        <Script src="${src}" data-key="${key}"${extra} strategy="afterInteractive" />
      </body>
    </html>
  );
}`,
    },
  };
}

const TRACK_SNIPPET = `window.whosLooking.track("signup", { plan: "pro" });`;
const CONSENT_SNIPPET = `window.whosLooking.showConsent();`;

/**
 * Copy-ready install snippets with the website's own key filled in.
 * @param {{ ingestUrl: string, keys: { production?: string, development?: string } }} props
 */
export default function InstallGuide({ ingestUrl, keys }) {
  const [env, setEnv] = useState(keys.production ? "production" : "development");
  const [platform, setPlatform] = useState("html");
  const [consent, setConsent] = useState(false);
  const baseId = useId();
  const key = keys[env];
  if (!key) return null;
  const all = snippets(ingestUrl, key, consent);
  const current = all[platform];

  function onTabKey(event) {
    const index = PLATFORMS.findIndex((p) => p.id === platform);
    const step = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
    if (!step) return;
    event.preventDefault();
    const next = PLATFORMS[(index + step + PLATFORMS.length) % PLATFORMS.length];
    setPlatform(next.id);
    document.getElementById(`${baseId}-tab-${next.id}`)?.focus();
  }

  return (
    <section className={styles.section} aria-labelledby="install-heading">
      <div className={styles.sectionHead}>
        <h2 id="install-heading" className={styles.sectionTitle}>Install</h2>
        <p className={styles.hint}>
          Add the script once and page views are counted automatically, route changes in single-page
          apps included.
        </p>
      </div>

      <div className={styles.install}>
        <div className={styles.installBar}>
          <div className={styles.tabs} role="tablist" aria-label="Platform" onKeyDown={onTabKey}>
            {PLATFORMS.map((p) => (
              <button
                key={p.id}
                id={`${baseId}-tab-${p.id}`}
                type="button"
                role="tab"
                className={styles.tab}
                aria-selected={platform === p.id}
                aria-controls={`${baseId}-panel`}
                tabIndex={platform === p.id ? 0 : -1}
                onClick={() => setPlatform(p.id)}
              >
                <Code2 aria-hidden="true" />
                {p.label}
              </button>
            ))}
          </div>

          <div className={styles.segmented} role="radiogroup" aria-label="Which key">
            {[
              { id: "production", label: "Live site", Icon: Globe },
              { id: "development", label: "Local development", Icon: LaptopMinimal },
            ].map(({ id, label, Icon }) =>
              keys[id] ? (
                <label key={id} className={styles.segment}>
                  <input
                    type="radio"
                    name={`${baseId}-env`}
                    value={id}
                    checked={env === id}
                    onChange={() => setEnv(id)}
                  />
                  <Icon aria-hidden="true" />
                  {label}
                </label>
              ) : null
            )}
          </div>
        </div>

        <label className={styles.installOption}>
          <input type="checkbox" className={styles.checkbox} checked={consent} onChange={(e) => setConsent(e.target.checked)} />
          <span>
            <strong>Ask visitors for consent first</strong>
            <span className={styles.hint}>
              Shows a small banner. Nothing is sent until the visitor chooses Allow, and their answer is
              remembered on their device.
            </span>
          </span>
        </label>

        <div id={`${baseId}-panel`} role="tabpanel" aria-labelledby={`${baseId}-tab-${platform}`} className={styles.codePanel}>
          <div className={styles.codeHead}>
            <span className={styles.codeFile}>{current.file}</span>
            <CopyButton value={current.code} label={`Copy ${PLATFORMS.find((p) => p.id === platform).label} snippet`} />
          </div>
          <pre className={styles.code}>
            <code>{current.code}</code>
          </pre>
        </div>
      </div>

      <div className={styles.installMore}>
        <div className={styles.moreItem}>
          <h3 className={styles.moreTitle}>Custom events</h3>
          <p className={styles.hint}>
            Count actions like sign-ups or purchases, with up to 30 properties.
          </p>
          <div className={styles.inlineCode}>
            <code>{TRACK_SNIPPET}</code>
            <CopyButton value={TRACK_SNIPPET} label="Copy custom event snippet" />
          </div>
        </div>
        <div className={styles.moreItem}>
          <h3 className={styles.moreTitle}>
            <FlaskConical aria-hidden="true" />
            Check that it works
          </h3>
          <p className={styles.hint}>
            Add <code className={styles.codeWord}>data-debug</code> to the script tag and open the
            browser console: every event and the server&apos;s answer are logged. Debug events stay out
            of your reports.
          </p>
        </div>
        {consent && (
          <div className={`${styles.moreItem} ${styles.moreWide}`}>
            <h3 className={styles.moreTitle}>
              <ShieldCheck aria-hidden="true" />
              The consent banner
            </h3>
            <p className={styles.hint}>
              It borrows your site&apos;s font and follows the visitor&apos;s light or dark mode.
              Visitors with Do Not Track on are never asked. Change the wording with{" "}
              <code className={styles.codeWord}>data-consent-title</code>,{" "}
              <code className={styles.codeWord}>-text</code>, <code className={styles.codeWord}>-accept</code> and{" "}
              <code className={styles.codeWord}>-decline</code>; link your policy with{" "}
              <code className={styles.codeWord}>data-consent-policy</code>; match your brand with{" "}
              <code className={styles.codeWord}>data-consent-accent</code>; move it with{" "}
              <code className={styles.codeWord}>data-consent-position=&quot;bottom-left&quot;</code> or{" "}
              <code className={styles.codeWord}>&quot;bottom&quot;</code>. To let visitors change their mind, call this
              from a &quot;Privacy settings&quot; link:
            </p>
            <div className={styles.inlineCode}>
              <code>{CONSENT_SNIPPET}</code>
              <CopyButton value={CONSENT_SNIPPET} label="Copy privacy settings snippet" />
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
