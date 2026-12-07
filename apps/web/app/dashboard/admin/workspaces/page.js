import { Suspense } from "react";
import { requireAdmin, listAdminWorkspaces } from "@/lib/admin";
import AdminHeader from "../AdminHeader";
import LimitForm from "./LimitForm";
import styles from "../admin.module.scss";

export const metadata = { title: "Workspaces · Admin" };

export default function AdminWorkspacesPage() {
  return (
    <main className={styles.page}>
      <AdminHeader
        current="workspaces"
        lead="Busiest first. Raise a trusted workspace's monthly limit, or set it to 0 to pause its ingestion. Changes are logged and reach the Worker within a minute."
      />
      <Suspense fallback={<p className={styles.empty} aria-busy="true">Loading…</p>}>
        <Workspaces />
      </Suspense>
    </main>
  );
}

async function Workspaces() {
  await requireAdmin();
  const workspaces = await listAdminWorkspaces();
  if (workspaces.length === 0) return <p className={styles.empty}>No workspaces yet.</p>;
  return (
    <div className={styles.tableWrap}>
      <table className={styles.table}>
        <caption className={styles.srOnly}>{workspaces.length} workspaces, busiest first</caption>
        <thead>
          <tr>
            <th scope="col">Workspace</th>
            <th scope="col" className={styles.num}>Members</th>
            <th scope="col" className={styles.num}>Websites</th>
            <th scope="col">Events this month</th>
            <th scope="col">Monthly limit</th>
          </tr>
        </thead>
        <tbody>
          {workspaces.map((w) => {
            const share = w.limit ? w.events / w.limit : 1;
            return (
              <tr key={w.id}>
                <td>
                  <div className={styles.primaryCell}>
                    <strong>{w.name}</strong>
                    <span>{w.ownerEmail ? `${w.ownerName || "Owner"}, ${w.ownerEmail}` : "No owner"}</span>
                  </div>
                </td>
                <td className={styles.num}>{w.members}</td>
                <td className={styles.num}>{w.websites}</td>
                <td>
                  <div className={styles.usageCell}>
                    <span>
                      {w.events.toLocaleString("en-US")}
                      {w.limit === 0 ? (
                        <>
                          {" "}
                          <span className={styles.chip} data-tone="danger">Paused</span>
                        </>
                      ) : (
                        ` (${Math.floor(share * 100)}%)`
                      )}
                    </span>
                    <div
                      className={styles.meter}
                      data-level={share >= 1 ? "reached" : undefined}
                      role="meter"
                      aria-label={`${w.name}: events used this month`}
                      aria-valuemin={0}
                      aria-valuemax={w.limit}
                      aria-valuenow={Math.min(w.events, w.limit)}
                      aria-valuetext={w.limit === 0 ? "Paused" : `${Math.floor(share * 100)}% used`}
                    >
                      <span style={{ width: `${Math.min(100, share * 100)}%` }} />
                    </div>
                  </div>
                </td>
                <td>
                  <LimitForm workspaceId={w.id} workspaceName={w.name} limit={w.limit} />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
