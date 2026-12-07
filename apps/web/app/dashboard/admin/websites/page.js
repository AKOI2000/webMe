import { Suspense } from "react";
import { requireAdmin, listAdminWebsites } from "@/lib/admin";
import AdminHeader from "../AdminHeader";
import styles from "../admin.module.scss";

export const metadata = { title: "Websites · Admin" };

function ago(date) {
  if (!date) return "Never";
  const minutes = Math.floor((Date.now() - new Date(date).getTime()) / 60000);
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 48) return `${hours} h ago`;
  return `${Math.floor(hours / 24)} days ago`;
}

export default function AdminWebsitesPage() {
  return (
    <main className={styles.page}>
      <AdminHeader current="websites" lead="Most recently active first. Turned-away events point at broken installs or abuse." />
      <Suspense fallback={<p className={styles.empty} aria-busy="true">Loading…</p>}>
        <Websites />
      </Suspense>
    </main>
  );
}

async function Websites() {
  await requireAdmin();
  const websites = await listAdminWebsites();
  if (websites.length === 0) return <p className={styles.empty}>No websites yet.</p>;
  return (
    <div className={styles.tableWrap}>
      <table className={styles.table}>
        <caption className={styles.srOnly}>{websites.length} websites, most recently active first</caption>
        <thead>
          <tr>
            <th scope="col">Website</th>
            <th scope="col">Workspace</th>
            <th scope="col">Last event</th>
            <th scope="col" className={styles.num}>Events, 30 days</th>
            <th scope="col" className={styles.num}>Turned away, 24 h</th>
          </tr>
        </thead>
        <tbody>
          {websites.map((s) => (
            <tr key={s.id}>
              <td>
                <div className={styles.primaryCell}>
                  <strong>{s.name}</strong>
                  <span>{s.domain}</span>
                </div>
              </td>
              <td>{s.workspace}</td>
              <td>{ago(s.lastEvent)}</td>
              <td className={styles.num}>{s.events30d.toLocaleString("en-US")}</td>
              <td className={styles.num}>
                {s.rejected24h > 0 ? <span className={styles.chip} data-tone="danger">{s.rejected24h.toLocaleString("en-US")}</span> : "0"}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
