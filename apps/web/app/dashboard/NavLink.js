"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import styles from "./shell.module.scss";

/** A top-bar link that marks itself current for its section. */
export default function NavLink({ href, match = href, children }) {
  const pathname = usePathname();
  const current = pathname === match || pathname.startsWith(`${match}/`);
  return (
    <Link href={href} className={styles.navLink} aria-current={current ? "page" : undefined}>
      {children}
    </Link>
  );
}
