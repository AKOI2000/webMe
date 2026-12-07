import Link from "next/link";
import { Building2, Globe, LayoutDashboard, ScrollText, Users } from "lucide-react";
import styles from "./admin.module.scss";

const SECTIONS = [
  { id: "overview", label: "Overview", path: "", Icon: LayoutDashboard },
  { id: "users", label: "Users", path: "/users", Icon: Users },
  { id: "workspaces", label: "Workspaces", path: "/workspaces", Icon: Building2 },
  { id: "websites", label: "Websites", path: "/websites", Icon: Globe },
  { id: "audit", label: "Audit log", path: "/audit", Icon: ScrollText },
];

/** @param {{ current: "overview" | "users" | "workspaces" | "websites" | "audit", lead?: string }} props */
export default function AdminHeader({ current, lead }) {
  return (
    <>
      <header className={styles.header}>
        <h1 className={styles.title}>Admin</h1>
        {lead && <p className={styles.lead}>{lead}</p>}
      </header>
      <nav aria-label="Admin" className={styles.sections}>
        {SECTIONS.map(({ id, label, path, Icon }) => (
          <Link key={id} href={`/dashboard/admin${path}`} className={styles.sectionLink} aria-current={id === current ? "page" : undefined}>
            <Icon aria-hidden="true" />
            {label}
          </Link>
        ))}
      </nav>
    </>
  );
}
