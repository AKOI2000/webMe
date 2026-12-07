import { Suspense } from "react";
import { Search } from "lucide-react";
import { requireAdmin, listAdminUsers } from "@/lib/admin";
import AdminHeader from "../AdminHeader";
import styles from "../admin.module.scss";

export const metadata = { title: "Users · Admin" };

const METHODS = { credential: "Email", github: "GitHub", google: "Google" };
const day = (d) => (d ? new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "Never");

export default function AdminUsersPage({ searchParams }) {
  return (
    <main className={styles.page}>
      <AdminHeader current="users" />
      <Suspense fallback={<p className={styles.empty} aria-busy="true">Loading…</p>}>
        <Users searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function Users({ searchParams }) {
  await requireAdmin();
  const query = (await searchParams)?.q;
  const search = typeof query === "string" ? query : "";
  const users = await listAdminUsers(search);

  return (
    <>
      <form className={styles.search} role="search" action="/dashboard/admin/users">
        <label htmlFor="user-search" className={styles.srOnly}>Search users</label>
        <input id="user-search" name="q" type="search" defaultValue={search} placeholder="Name or email" autoComplete="off" />
        <button type="submit">
          <Search aria-hidden="true" />
          Search
        </button>
      </form>

      {users.length === 0 ? (
        <p className={styles.empty}>{search ? `No users match “${search}”.` : "No users yet."}</p>
      ) : (
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <caption className={styles.srOnly}>{users.length} users, newest first</caption>
            <thead>
              <tr>
                <th scope="col">User</th>
                <th scope="col">Email</th>
                <th scope="col">Signs in with</th>
                <th scope="col" className={styles.num}>Workspaces</th>
                <th scope="col" className={styles.num}>Events this month</th>
                <th scope="col">Joined</th>
                <th scope="col">Last active</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id}>
                  <td>
                    <div className={styles.primaryCell}>
                      <strong>{u.name || "No name"}</strong>
                      <span>{u.email}</span>
                    </div>
                  </td>
                  <td>
                    <span className={styles.chip} data-tone={u.emailVerified ? "ok" : "warn"}>{u.emailVerified ? "Confirmed" : "Not confirmed"}</span>
                  </td>
                  <td>
                    <div className={styles.chips}>
                      {u.methods.map((m) => (
                        <span key={m} className={styles.chip}>{METHODS[m] ?? m}</span>
                      ))}
                    </div>
                  </td>
                  <td className={styles.num}>{u.workspaces}</td>
                  <td className={styles.num}>{u.monthEvents.toLocaleString("en-US")}</td>
                  <td>{day(u.createdAt)}</td>
                  <td>{day(u.lastSeen)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
