import { Suspense } from "react";
import { prisma } from "@repo/db";
import { requireSession } from "@/lib/session";
import SignOutButton from "./SignOutButton";
import styles from "./dashboard.module.scss";

export const metadata = { title: "Dashboard · Analytics" };

export default function DashboardPage() {
  return (
    <main className={styles.page}>
      <Suspense fallback={<div className={styles.skeleton} />}>
        <DashboardContent />
      </Suspense>
    </main>
  );
}

async function DashboardContent() {
  const { user } = await requireSession();
  const memberships = await prisma.membership.findMany({
    where: { userId: user.id },
    include: { workspace: { include: { _count: { select: { websites: true } } } } },
    orderBy: { createdAt: "asc" },
  });

  return (
    <>
      <header className={styles.header}>
        <div>
          <h1 className={styles.title}>Hi, {user.name.split(" ")[0]}</h1>
          <p className={styles.muted}>{user.email}</p>
        </div>
        <SignOutButton className={styles.button} />
      </header>

      {memberships.map(({ workspace, role }) => (
        <section key={workspace.id} className={styles.card}>
          <h2 className={styles.cardTitle}>{workspace.name}</h2>
          <p className={styles.muted}>
            {role} · {workspace._count.websites} website
            {workspace._count.websites === 1 ? "" : "s"}
          </p>
          <p className={styles.muted}>Adding websites is the next step.</p>
        </section>
      ))}
    </>
  );
}
