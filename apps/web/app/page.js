import Link from "next/link";
import { CircleCheck, CircleX } from "lucide-react";
import Logo from "./dashboard/Logo";
import HeroDemo from "./_landing/HeroDemo";
import SetupTabs from "./_landing/SetupTabs";
import CodePanel from "./_landing/CodePanel";
import ReportPreview from "./_landing/ReportPreview";
import LandingMotion from "./_landing/LandingMotion";
import { appUrl, ingestUrl } from "@/lib/install";
import styles from "./landing.module.scss";

export const metadata = {
  title: { absolute: "whosLooking: cookie-free website analytics" },
  description: "Cookie-free website analytics you install with one line of code. Free for up to 50,000 events a month.",
};

// Runs before first paint: hides the hero so its entrance (HeroDemo) can reveal it
// without a flash. Skipped under reduced motion; undone after 3s if the entrance
// never runs, so the page always shows.
const HIDE_BEFORE_ENTRANCE = `(function(){var s=document.currentScript.parentElement;if(matchMedia("(prefers-reduced-motion: reduce)").matches)return;s.setAttribute("data-motion","");setTimeout(function(){if(!window.__landingMotionReady)s.removeAttribute("data-motion")},3000)})();`;

const KEY = "pk_live_YOUR_KEY";

function setups(src) {
  return [
    {
      id: "html",
      label: "HTML",
      title: "Plain HTML or a site builder",
      where: "Paste it into the <head> of every page, or into your builder's custom code setting.",
      file: "index.html",
      code: `<head>\n  …\n  <script defer src="${src}/t.js" data-key="${KEY}"></script>\n</head>`,
      highlight: KEY,
      guide: "/docs/install/html",
    },
    {
      id: "ejs",
      label: "EJS",
      title: "EJS and other server templates",
      where: "Add it once to the head partial every page includes. The key comes from your environment, so development and production each use their own.",
      file: "views/partials/head.ejs",
      code: `<script defer src="${src}/t.js" data-key="<%= whosLookingKey %>"></script>`,
      highlight: "<%= whosLookingKey %>",
      guide: "/docs/install/templates",
    },
    {
      id: "react",
      label: "React",
      title: "React with Vite",
      where: "Add it to index.html. Vite fills in your development key for npm run dev and your live key for the build. React Router page changes are counted for you.",
      file: "index.html",
      code: `<script defer src="${src}/t.js" data-key="%VITE_WHOSLOOKING_KEY%"></script>`,
      highlight: "%VITE_WHOSLOOKING_KEY%",
      guide: "/docs/install/react",
    },
    {
      id: "next",
      label: "Next.js",
      title: "Next.js",
      where: "Add the Script component to your root layout. Every route change is counted for you.",
      file: "app/layout.js",
      code: `import Script from "next/script";\n\n// inside <body>, after {children}:\n<Script src="${src}/t.js" data-key="${KEY}" strategy="afterInteractive" />`,
      highlight: KEY,
      guide: "/docs/install/nextjs",
    },
  ];
}

export default function Home() {
  const src = ingestUrl();
  return (
    <div id="landing" className={styles.page} suppressHydrationWarning>
      <script dangerouslySetInnerHTML={{ __html: HIDE_BEFORE_ENTRANCE }} />
      <header className={styles.bar} data-bar>
        <div className={`${styles.container} ${styles.barInner}`}>
          <Link href="/" className={styles.brand} aria-label="whosLooking home">
            <Logo className={styles.logo} />
            <span>whosLooking</span>
          </Link>
          <Link href="/docs" className={styles.barLink}>
            Docs
          </Link>
          <Link href="/sign-in" className={styles.barLink} data-hide-sm>
            Sign in
          </Link>
          <Link href="/sign-up" className={styles.barAction}>
            Start free
          </Link>
        </div>
      </header>

      <main>
        <section className={styles.hero} aria-labelledby="hero-title">
          <div className={`${styles.container} ${styles.heroGrid}`}>
            <div className={styles.heroText} data-hero-text>
              <h1 id="hero-title" className={styles.title} data-hero-title>
                See who&apos;s looking. Never who they are.
              </h1>
              <p className={styles.lead}>Cookie-free website analytics you install with one line of code.</p>
              <div className={styles.actions}>
                <Link href="/sign-up" className={styles.primary}>
                  Start free
                </Link>
                <Link href="/docs/quick-start" className={styles.secondary}>
                  Read the quick start
                </Link>
              </div>
            </div>
            <HeroDemo src={src} rootId="landing" />
          </div>
        </section>

        <section className={styles.section} data-gap="s" aria-labelledby="setup-title">
          <div className={styles.container}>
            <div className={styles.splitHead}>
              <h2 id="setup-title" className={styles.h2} data-reveal>
                One line, wherever you build
              </h2>
              <p className={styles.sub} data-reveal>
                The script is the same everywhere. Only the file you put it in changes.
              </p>
            </div>
            <div data-reveal>
              <SetupTabs setups={setups(src)} />
            </div>
          </div>
        </section>

        <section className={styles.section} aria-labelledby="reports-title">
          <div className={styles.container}>
            <div className={styles.stackHead}>
              <h2 id="reports-title" className={styles.h2} data-reveal>
                Numbers you can explain
              </h2>
              <p className={styles.sub} data-reveal>
                Visitors, visits, pages and where people came from, each counted by a rule written in plain words.
              </p>
            </div>
            <div data-reveal>
              <ReportPreview />
            </div>
            <p className={styles.after} data-reveal>
              <Link href="/docs/reports/how-we-count" className={styles.textLink}>
                See how every number is counted
              </Link>
            </p>
          </div>
        </section>

        <section className={styles.section} data-gap="s" aria-labelledby="privacy-title">
          <div className={`${styles.container} ${styles.ledgerWrap}`}>
            <div className={styles.ledgerHead}>
              <h2 id="privacy-title" className={styles.h2} data-reveal>
                Private by default
              </h2>
              <p className={styles.sub} data-reveal>
                No cookies and no profiles, so many sites need no consent banner for it. If yours does, one attribute adds one.
              </p>
              <p data-reveal>
                <Link href="/docs/privacy" className={styles.textLink}>
                  Read exactly what&apos;s collected
                </Link>
              </p>
            </div>
            <div className={styles.facts}>
              <div className={styles.factCol} data-tone="keep" data-reveal>
                <h3>
                  <CircleCheck aria-hidden="true" /> What we store
                </h3>
                <ul>
                  <li>The page address, without query strings</li>
                  <li>The name of the site a visitor came from</li>
                  <li>Country, browser and device type</li>
                  <li>A visitor ID that changes every day</li>
                </ul>
              </div>
              <div className={styles.factCol} data-tone="never" data-reveal>
                <h3>
                  <CircleX aria-hidden="true" /> What we never store
                </h3>
                <ul>
                  <li>IP addresses</li>
                  <li>Cookies or anything that follows a person</li>
                  <li>Full browser details</li>
                  <li>Anything that links one website&apos;s visitors to another&apos;s</li>
                </ul>
              </div>
            </div>
          </div>
        </section>

        <section className={styles.section} aria-labelledby="dev-title">
          <div className={styles.container}>
            <div className={styles.splitHead}>
              <h2 id="dev-title" className={styles.h2} data-reveal>
                Count what matters to you
              </h2>
              <p className={styles.sub} data-reveal>
                Track sign-ups and purchases, then read every number from your own code.
              </p>
            </div>
            <ul className={styles.devRows}>
              <li className={styles.devRow} data-reveal>
                <div className={styles.devText}>
                  <h3>Custom events</h3>
                  <p>One call, with properties to break it down.</p>
                  <Link href="/docs/track/custom-events" className={styles.textLink}>
                    Custom events guide
                  </Link>
                </div>
                <CodePanel file="Anywhere in your site" code={`window.whosLooking.track("signup", { plan: "pro" });`} />
              </li>
              <li className={styles.devRow} data-reveal>
                <div className={styles.devText}>
                  <h3>Stats API</h3>
                  <p>The dashboard&apos;s numbers as JSON, for your own app.</p>
                  <Link href="/docs/api" className={styles.textLink}>
                    API guide
                  </Link>
                </div>
                <CodePanel file="Terminal" code={`curl "${appUrl()}/api/v1/stats?range=7d" \\\n  -H "Authorization: Bearer $WHOSLOOKING_API_KEY"`} />
              </li>
            </ul>
          </div>
        </section>

        <section className={styles.band} aria-labelledby="plan-title">
          <div className={`${styles.container} ${styles.plan}`}>
            <div className={styles.planIntro} data-reveal>
              <h2 id="plan-title" className={styles.h2}>
                Free to start
              </h2>
              <p className={styles.price}>$0</p>
              <p className={styles.sub}>Everything on this page, with no card.</p>
              <Link href="/sign-up" className={styles.primary}>
                Create your account
              </Link>
            </div>
            <ul className={styles.planList} data-reveal>
              <li>
                <span>Events each month</span>
                <strong>50,000</strong>
              </li>
              <li>
                <span>Websites</span>
                <strong>5</strong>
              </li>
              <li>
                <span>Raw event history</span>
                <strong>30 days</strong>
              </li>
              <li>
                <span>Reports</span>
                <strong>Kept while your site exists</strong>
              </li>
              <li>
                <span>Stats API keys</span>
                <strong>10 per website</strong>
              </li>
            </ul>
          </div>
        </section>
      </main>

      <footer className={styles.footer}>
        <div className={`${styles.container} ${styles.footerInner}`}>
          <ul className={styles.footerLinks}>
            <li>
              <Link href="/docs" className={styles.barLink}>
                Docs
              </Link>
            </li>
            <li>
              <Link href="/docs/privacy" className={styles.barLink}>
                Privacy
              </Link>
            </li>
            <li>
              <Link href="/docs/limits" className={styles.barLink}>
                Free plan
              </Link>
            </li>
            <li>
              <Link href="/sign-in" className={styles.barLink}>
                Sign in
              </Link>
            </li>
          </ul>
          <Link href="/" className={styles.mast} aria-label="whosLooking home">
            <Logo className={styles.logo} />
            <span>whosLooking</span>
          </Link>
        </div>
      </footer>
      <LandingMotion rootId="landing" />
    </div>
  );
}
