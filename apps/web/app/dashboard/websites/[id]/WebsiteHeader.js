import Link from "next/link";
import { Bug, ChartColumn, Clock, Code, Globe, KeyRound, MousePointerClick, Settings } from "lucide-react";
import Breadcrumbs from "../Breadcrumbs";
import DocLink from "../../DocLink";
import styles from "../websites.module.scss";

const SECTIONS = [
  { id: "reports", label: "Reports", path: "", Icon: ChartColumn, guide: ["/docs/reports", "Reading your reports"] },
  { id: "events", label: "Events", path: "/events", Icon: MousePointerClick, guide: ["/docs/track/custom-events", "Custom events guide"] },
  { id: "debug", label: "Debug", path: "/debug", Icon: Bug, guide: ["/docs/debug", "Fixing problems"] },
  { id: "install", label: "Install", path: "/install", Icon: Code, guide: ["/docs/install", "Install guides"] },
  { id: "api", label: "API", path: "/api", Icon: KeyRound, guide: ["/docs/api", "Stats API guide"] },
  { id: "settings", label: "Settings", path: "/settings", Icon: Settings, guide: ["/docs/data", "Keeping and deleting data"] },
];

/**
 * Title, domain, timezone and the website's sections. Shared by its screens.
 * @param {{ website: { id: string, name: string, domain: string, timezone: string }, current: "reports" | "events" | "debug" | "install" | "api" | "settings" }} props
 */
export default function WebsiteHeader({ website, current }) {
  const base = `/dashboard/websites/${website.id}`;
  const [guideHref, guideLabel] = SECTIONS.find((s) => s.id === current).guide;
  return (
    <>
      <Breadcrumbs items={[{ href: "/dashboard", label: "Websites" }, { label: website.name }]} />
      <header className={styles.header}>
        <h1 className={styles.title}>{website.name}</h1>
        <dl className={styles.meta}>
          <div className={styles.metaItem}>
            <dt>
              <Globe aria-hidden="true" />
              <span className={styles.srOnly}>Domain</span>
            </dt>
            <dd>{website.domain}</dd>
          </div>
          <div className={styles.metaItem}>
            <dt>
              <Clock aria-hidden="true" />
              <span className={styles.srOnly}>Reports in</span>
            </dt>
            <dd>Reports in {website.timezone.replaceAll("_", " ")}</dd>
          </div>
          <div className={styles.metaGuide}>
            <DocLink href={guideHref}>{guideLabel}</DocLink>
          </div>
        </dl>
      </header>
      <nav aria-label="Website" className={styles.sections}>
        {SECTIONS.map(({ id, label, path, Icon }) => (
          <Link key={id} href={`${base}${path}`} className={styles.sectionLink} aria-current={id === current ? "page" : undefined}>
            <Icon aria-hidden="true" />
            {label}
          </Link>
        ))}
      </nav>
    </>
  );
}
