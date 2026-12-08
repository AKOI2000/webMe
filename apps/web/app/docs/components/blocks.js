import Link from "next/link";
import { BarChart3, Bug, CircleAlert, Code2, Database, Info, KeyRound, Lightbulb, MousePointerClick, Rocket, ShieldCheck, UserRound } from "lucide-react";
import styles from "../prose.module.scss";

// Building blocks the MDX pages use without importing them (see mdx-components.js).

/** The opening paragraph: what the page is for. */
export function Lead({ children }) {
  return <p className={styles.lead}>{children}</p>;
}

const TONES = {
  note: { Icon: Info, label: "Note" },
  tip: { Icon: Lightbulb, label: "Tip" },
  warning: { Icon: CircleAlert, label: "Important" },
};

function Callout({ tone, title, children }) {
  const { Icon, label } = TONES[tone];
  return (
    <aside className={styles.callout} data-tone={tone} aria-label={title ?? label}>
      <Icon aria-hidden="true" />
      <div>
        {title && <p className={styles.calloutTitle}>{title}</p>}
        {children}
      </div>
    </aside>
  );
}

export const Note = (props) => <Callout tone="note" {...props} />;
export const Tip = (props) => <Callout tone="tip" {...props} />;
export const Warning = (props) => <Callout tone="warning" {...props} />;

/** A numbered sequence: wrap <Step title="…"> elements. */
export function Steps({ children }) {
  return <ol className={styles.steps}>{children}</ol>;
}

export function Step({ title, children }) {
  return (
    <li className={styles.step}>
      <p className={styles.stepTitle}>{title}</p>
      {children}
    </li>
  );
}

/** A grid of links to other pages. */
export function Cards({ children }) {
  return <div className={styles.cards}>{children}</div>;
}

const ICONS = { rocket: Rocket, code: Code2, click: MousePointerClick, chart: BarChart3, bug: Bug, key: KeyRound, shield: ShieldCheck, data: Database, user: UserRound };

/** icon: rocket, code, click, chart, bug, key, shield, data or user. */
export function Card({ href, title, icon, children }) {
  const Icon = ICONS[icon];
  return (
    <Link href={href} className={styles.card}>
      {Icon ? <Icon aria-hidden="true" /> : <span />}
      <span className={styles.cardTitle}>{title}</span>
      <span className={styles.cardText}>{children}</span>
    </Link>
  );
}
