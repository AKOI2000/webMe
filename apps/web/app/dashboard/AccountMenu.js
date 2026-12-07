"use client";

import { useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { ChevronDown, ShieldCheck, UserRound } from "lucide-react";
import SignOutButton from "./SignOutButton";
import styles from "./shell.module.scss";

/** The signed-in person: initials button, and a menu with their email and sign out. */
export default function AccountMenu({ name, email, admin = false }) {
  const [open, setOpen] = useState(false);
  const root = useRef(null);
  const menuId = useId();
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join("");

  useEffect(() => {
    if (!open) return;
    const onPointer = (event) => {
      if (!root.current?.contains(event.target)) setOpen(false);
    };
    const onKey = (event) => {
      if (event.key === "Escape") {
        setOpen(false);
        root.current?.querySelector("button")?.focus();
      }
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div className={styles.account} ref={root}>
      <button
        type="button"
        className={styles.accountButton}
        aria-expanded={open}
        aria-controls={menuId}
        onClick={() => setOpen((v) => !v)}
      >
        <span className={styles.avatar} aria-hidden="true">{initials || "?"}</span>
        <span className={styles.accountName}>{name.split(" ")[0]}</span>
        <ChevronDown className={styles.chevron} aria-hidden="true" />
      </button>

      {open && (
        <div id={menuId} className={styles.menu}>
          <div className={styles.menuWho}>
            <p className={styles.menuName}>{name}</p>
            <p className={styles.menuEmail}>{email}</p>
          </div>
          <Link href="/dashboard/account" className={styles.menuItem} onClick={() => setOpen(false)}>
            <UserRound aria-hidden="true" />
            Account
          </Link>
          {admin && (
            <Link href="/dashboard/admin" className={styles.menuItem} onClick={() => setOpen(false)}>
              <ShieldCheck aria-hidden="true" />
              Admin
            </Link>
          )}
          <SignOutButton className={styles.menuItem} />
        </div>
      )}
    </div>
  );
}
