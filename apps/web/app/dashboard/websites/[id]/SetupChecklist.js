import Link from "next/link";
import { Check, Code } from "lucide-react";
import WaitingForFirstVisit from "./_reports/WaitingForFirstVisit";
import DocLink from "../../DocLink";
import styles from "../websites.module.scss";

/**
 * The first-run checklist, shown until a website's first visit arrives: add the
 * website (done), add the script (the step you're on), see the first visit
 * (listening). We can't see the script until it sends something, so step 2
 * stays current until step 3 completes; the page then refreshes itself.
 * @param {{ website: { id: string, name: string, domain: string }, here: "reports" | "install" }} props
 */
export default function SetupChecklist({ website, here }) {
  return (
    <section className={styles.checklist} aria-labelledby="checklist-heading">
      <div className={styles.sectionHead}>
        <h2 id="checklist-heading" className={styles.sectionTitle}>
          Set up {website.name}
        </h2>
        <p className={styles.hint}>Three steps. Your reports start with the first visit.</p>
      </div>

      <ol className={styles.steps}>
        <li className={styles.step} data-state="done">
          <span className={styles.stepMark} aria-hidden="true">
            <Check />
          </span>
          <div className={styles.stepBody}>
            <h3 className={styles.stepTitle}>
              <span className={styles.srOnly}>Done: </span>Add your website
            </h3>
            <p className={styles.hint}>
              {website.domain} is added, with one key for your live site and one for local development.
            </p>
          </div>
        </li>

        <li className={styles.step} data-state="current" aria-current="step">
          <span className={styles.stepMark} aria-hidden="true">
            2
          </span>
          <div className={styles.stepBody}>
            <h3 className={styles.stepTitle}>
              <span className={styles.srOnly}>Now: </span>Add the script to your site
            </h3>
            <p className={styles.hint}>
              One line in the <code className={styles.codeWord}>&lt;head&gt;</code> of every page, with your key in it. Then publish
              your site as you normally do.
            </p>
            <div className={styles.stepActions}>
              {here === "reports" ? (
                <Link href={`/dashboard/websites/${website.id}/install`} className={styles.primary}>
                  <Code aria-hidden="true" />
                  Get the script
                </Link>
              ) : (
                <a href="#install-heading" className={styles.secondary}>
                  <Code aria-hidden="true" />
                  Pick your setup below
                </a>
              )}
              <DocLink href="/docs/install">Which setup do I have?</DocLink>
            </div>
          </div>
        </li>

        <li className={styles.step} data-state="next">
          <span className={styles.stepMark} aria-hidden="true">
            3
          </span>
          <div className={styles.stepBody}>
            <h3 className={styles.stepTitle}>
              <span className={styles.srOnly}>Then: </span>See your first visit
            </h3>
            <WaitingForFirstVisit websiteId={website.id}>
              Open {website.domain} in a browser. This page updates by itself when the first visit arrives.
            </WaitingForFirstVisit>
            <DocLink href="/docs/debug/troubleshooting">Nothing arriving? Troubleshooting</DocLink>
          </div>
        </li>
      </ol>
    </section>
  );
}
