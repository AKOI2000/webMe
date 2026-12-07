import { Suspense } from "react";
import { requireAdmin, listAuditLog } from "@/lib/admin";
import AdminHeader from "../AdminHeader";
import styles from "../admin.module.scss";

export const metadata = { title: "Audit log · Admin" };

const when = (d) => new Date(d).toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "UTC" }) + " UTC";

/** One line describing the change, in words. */
function describe(entry) {
  if (entry.action === "workspace.limit") {
    const fmt = (v) => (v === 0 ? "0 (paused)" : Number(v).toLocaleString("en-US"));
    return `Monthly limit ${fmt(entry.before?.monthlyEventLimit)} → ${fmt(entry.after?.monthlyEventLimit)}`;
  }
  return entry.action;
}

export default function AdminAuditPage() {
  return (
    <main className={styles.page}>
      <AdminHeader current="audit" lead="Every change made from the admin pages: who, what and when. The latest 100." />
      <Suspense fallback={<p className={styles.empty} aria-busy="true">Loading…</p>}>
        <Audit />
      </Suspense>
    </main>
  );
}

async function Audit() {
  await requireAdmin();
  const entries = await listAuditLog();
  if (entries.length === 0) return <p className={styles.empty}>No changes yet.</p>;
  return (
    <div className={styles.tableWrap}>
      <table className={styles.table}>
        <caption className={styles.srOnly}>Admin changes, newest first</caption>
        <thead>
          <tr>
            <th scope="col">When</th>
            <th scope="col">Who</th>
            <th scope="col">Target</th>
            <th scope="col">Change</th>
          </tr>
        </thead>
        <tbody>
          {entries.map((e) => (
            <tr key={e.id}>
              <td>{when(e.createdAt)}</td>
              <td>{e.actorEmail}</td>
              <td>
                <div className={styles.primaryCell}>
                  <strong>{e.targetName}</strong>
                  <span>{e.targetType}</span>
                </div>
              </td>
              <td>{describe(e)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
