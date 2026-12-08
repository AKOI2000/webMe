"use client";

import { useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, X } from "lucide-react";
import Logo from "../dashboard/Logo";
import styles from "./publicNav.module.scss";

// The top bar for every public page: the home page, the docs and the sign-in pages.
// Wide screens: wordmark, the main docs destinations, Sign in and one action.
// Narrow screens: wordmark, the action and a menu button that opens a full sheet.
// Colours come from whatever tokens the page sets (the home page is always dark).
const LINKS = [
  { href: "/docs", label: "Docs", match: (p) => p.startsWith("/docs") && !["/docs/quick-start", "/docs/api", "/docs/privacy", "/docs/limits"].some((x) => p.startsWith(x)) },
  { href: "/docs/quick-start", label: "Quick start" },
  { href: "/docs/api", label: "Stats API" },
  { href: "/docs/privacy", label: "Privacy" },
  { href: "/docs/limits", label: "Free plan" },
];

const ACTIONS = {
  start: { href: "/sign-up", label: "Start free" },
  dashboard: { href: "/dashboard", label: "Open dashboard" },
};

/**
 * @param {{ action?: "start" | "dashboard", variant?: "full" | "auth", sticky?: boolean, wide?: boolean }} props
 *   action: the filled button on the right. variant "auth": the compact bar beside a form.
 *   wide: line up with the docs' wider columns.
 */
export default function PublicNav({ action = "start", variant = "full", sticky = true, wide = false }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [openedAt, setOpenedAt] = useState(pathname);
  const buttonRef = useRef(null);
  const sheetId = useId();

  // A new page closes the menu (adjusting state during render, not in an effect).
  if (openedAt !== pathname) {
    setOpenedAt(pathname);
    setOpen(false);
  }

  // Clear over the top of the page; a solid bar with a rule once it scrolls.
  useEffect(() => {
    if (!sticky) return;
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [sticky]);

  // While the sheet is open: no page scroll behind it, Escape closes it.
  useEffect(() => {
    if (!open) return;
    const root = document.documentElement;
    const before = root.style.overflow;
    root.style.overflow = "hidden";
    const onKey = (event) => {
      if (event.key !== "Escape") return;
      setOpen(false);
      buttonRef.current?.focus();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      root.style.overflow = before;
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const onSignIn = pathname === "/sign-in";
  const onSignUp = pathname === "/sign-up";
  // On the sign-up page the action would point at itself: offer Sign in instead.
  const main = onSignUp ? { href: "/sign-in", label: "Sign in" } : ACTIONS[action];
  const showSignIn = !onSignIn && !onSignUp;
  const current = (link) => (link.match ? link.match(pathname) : pathname.startsWith(link.href));

  if (variant === "auth") {
    return (
      <nav className={styles.compact} aria-label="Main">
        <Link href="/" className={styles.brand} aria-label="whosLooking home">
          <Logo className={styles.logo} />
          <span>whosLooking</span>
        </Link>
        <Link href="/docs" className={styles.link}>
          Docs
        </Link>
        <Link href={onSignIn ? "/sign-up" : "/sign-in"} className={styles.link}>
          {onSignIn ? "Create an account" : "Sign in"}
        </Link>
      </nav>
    );
  }

  return (
    <header className={styles.bar} data-wide={wide || undefined} data-sticky={sticky || undefined} data-scrolled={scrolled || open || undefined} data-open={open || undefined}>
      <div className={styles.inner}>
        <Link href="/" className={styles.brand} aria-label="whosLooking home">
          <Logo className={styles.logo} />
          <span>whosLooking</span>
        </Link>

        <nav className={styles.links} aria-label="Main">
          {LINKS.map((link) => (
            <Link key={link.href} href={link.href} className={styles.link} aria-current={current(link) ? "page" : undefined}>
              {link.label}
            </Link>
          ))}
        </nav>

        <div className={styles.end}>
          {showSignIn && (
            <Link href="/sign-in" className={`${styles.link} ${styles.wideOnly}`}>
              Sign in
            </Link>
          )}
          <Link href={main.href} className={styles.action}>
            {main.label}
          </Link>
          <button
            ref={buttonRef}
            type="button"
            className={styles.menuButton}
            aria-expanded={open}
            aria-controls={sheetId}
            aria-label={open ? "Close menu" : "Open menu"}
            onClick={() => setOpen((v) => !v)}
          >
            <span className={styles.menuIcons} aria-hidden="true">
              <Menu />
              <X />
            </span>
          </button>
        </div>
      </div>

      <div id={sheetId} className={styles.sheet} inert={!open || undefined}>
        <nav aria-label="Menu" className={styles.sheetLinks}>
          {LINKS.map((link, i) => (
            <Link
              key={link.href}
              href={link.href}
              className={styles.sheetLink}
              style={{ "--i": i }}
              aria-current={current(link) ? "page" : undefined}
              onClick={() => setOpen(false)}
            >
              {link.label}
            </Link>
          ))}
        </nav>
        <div className={styles.sheetActions} style={{ "--i": LINKS.length }}>
          {showSignIn && (
            <Link href="/sign-in" className={styles.sheetSecondary} onClick={() => setOpen(false)}>
              Sign in
            </Link>
          )}
          <Link href={main.href} className={styles.sheetPrimary} onClick={() => setOpen(false)}>
            {main.label}
          </Link>
        </div>
      </div>
    </header>
  );
}
