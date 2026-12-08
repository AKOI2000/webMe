import { Suspense } from "react";
import Link from "next/link";
import { requireSession } from "@/lib/session";
import { isAdmin } from "@/lib/admin";
import Logo from "./Logo";
import NavLink from "./NavLink";
import AccountMenu from "./AccountMenu";
import UsageBanner from "./UsageBanner";
import VerifyEmailBanner from "./VerifyEmailBanner";
import styles from "./shell.module.scss";

// Shell for every signed-in screen: one top bar, then the page.
export default function DashboardLayout({ children }) {
  return (
    <div className={styles.shell}>
      <header className={styles.bar}>
        <div className={styles.barInner}>
          <Link href="/dashboard" className={styles.brand} aria-label="whosLooking, all websites">
            <Logo className={styles.logo} />
            <span>whosLooking</span>
          </Link>
          <nav className={styles.nav} aria-label="Main">
            <Suspense
              fallback={
                <Link href="/dashboard" className={styles.navLink}>
                  Websites
                </Link>
              }
            >
              <NavLink href="/dashboard">Websites</NavLink>
            </Suspense>
            <Link href="/docs" className={styles.navLink}>
              Docs
            </Link>
          </nav>
          <Suspense fallback={<span className={styles.accountPlaceholder} aria-hidden="true" />}>
            <Account />
          </Suspense>
        </div>
      </header>
      <Suspense fallback={null}>
        <VerifyEmailBanner />
      </Suspense>
      <Suspense fallback={null}>
        <UsageBanner />
      </Suspense>
      {children}
    </div>
  );
}

async function Account() {
  const { user } = await requireSession();
  return <AccountMenu name={user.name} email={user.email} admin={isAdmin(user)} />;
}
