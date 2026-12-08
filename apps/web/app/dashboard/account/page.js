import { Suspense } from "react";
import { redirect } from "next/navigation";
import { requireSession } from "@/lib/session";
import { getAccount } from "@/lib/account";
import DeleteAccount from "./DeleteAccount";
import site from "../websites/websites.module.scss";
import DocLink from "../DocLink";
import styles from "./account.module.scss";

export const metadata = { title: "Account" };

const METHODS = { credential: "Email and password", github: "GitHub", google: "Google" };

export default function AccountPage() {
  return (
    <main className={site.page}>
      <Suspense fallback={<div className={site.skeletonBlock} aria-busy="true" aria-label="Loading account" />}>
        <AccountContent />
      </Suspense>
    </main>
  );
}

async function AccountContent() {
  const { user } = await requireSession();
  const account = await getAccount(user.id);
  if (!account) redirect("/sign-in");
  const solo = account.workspaces.filter((w) => w._count.memberships === 1).map((w) => ({ name: w.name, websites: w._count.websites }));
  const blockedBy = account.workspaces.find((w) => w._count.memberships > 1 && w.role === "owner")?.name ?? null;
  const joined = account.createdAt.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });

  return (
    <>
      <header className={site.header}>
        <h1 className={site.title}>Account</h1>
        <DocLink href="/docs/account">Account guide</DocLink>
      </header>

      <section className={site.section} aria-labelledby="profile-heading">
        <h2 id="profile-heading" className={site.sectionTitle}>Profile</h2>
        <dl className={styles.profile}>
          <div className={styles.row}>
            <dt>Name</dt>
            <dd>{account.name}</dd>
          </div>
          <div className={styles.row}>
            <dt>Email</dt>
            <dd>
              {account.email}
              <span className={styles.chip} data-ok={account.emailVerified || undefined}>{account.emailVerified ? "Verified" : "Not verified"}</span>
            </dd>
          </div>
          <div className={styles.row}>
            <dt>Signs in with</dt>
            <dd>{account.methods.map((m) => METHODS[m] ?? m).join(", ") || "None"}</dd>
          </div>
          <div className={styles.row}>
            <dt>Joined</dt>
            <dd>{joined}</dd>
          </div>
        </dl>
      </section>

      <section className={site.section} aria-labelledby="workspaces-heading">
        <h2 id="workspaces-heading" className={site.sectionTitle}>Workspaces</h2>
        <ul className={styles.profile}>
          {account.workspaces.map((w) => (
            <li key={w.id} className={styles.row}>
              <span className={styles.workspaceName}>{w.name}</span>
              <span className={styles.workspaceMeta}>
                {w._count.websites} {w._count.websites === 1 ? "website" : "websites"}, {w.role === "owner" ? "owner" : "member"}
              </span>
            </li>
          ))}
        </ul>
      </section>

      <DeleteAccount email={account.email} solo={solo} blockedBy={blockedBy} />
    </>
  );
}
