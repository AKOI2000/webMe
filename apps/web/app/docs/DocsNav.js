"use client";

import { useRef } from "react";
import Link from "next/link";
import gsap from "gsap";
import { usePathname } from "next/navigation";
import { ArrowLeft, ArrowRight, ChevronRight } from "lucide-react";
import { DOCS_NAV, DOCS_PAGES } from "./docs-nav";
import { MOTION, reducedMotion, useGlideMarker } from "./motion";
import styles from "./docs.module.scss";

function Groups({ current }) {
  return (
    <div className={styles.groups}>
      {DOCS_NAV.map((group) => (
        <div key={group.title}>
          <p className={styles.groupTitle}>{group.title}</p>
          <ul className={styles.groupList}>
            {group.pages.map((page) => (
              <li key={page.href}>
                <Link href={page.href} className={styles.navItem} aria-current={page.href === current ? "page" : undefined}>
                  {page.title}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}

/** The sections list (wide screens). An amber marker glides to the current page. */
export function Sidebar() {
  const current = usePathname();
  const navRef = useRef(null);
  const markerRef = useRef(null);
  useGlideMarker(navRef, markerRef, '[aria-current="page"]', current, 6);
  return (
    <nav ref={navRef} className={styles.sidebar} aria-label="Docs">
      <span ref={markerRef} className={styles.marker} aria-hidden="true" />
      <Groups current={current} />
    </nav>
  );
}

// Opening the phone menu: its sections ease in, one after another. Opacity, not
// autoAlpha, so a quick tap on a link still lands while they fade in.
function revealGroups(event) {
  const details = event.currentTarget;
  if (!details.open || reducedMotion()) return;
  const { duration, stagger, ease, y } = MOTION.menu;
  gsap.fromTo(details.querySelectorAll("nav > div > div"), { opacity: 0, y }, { opacity: 1, y: 0, duration, stagger, ease, clearProps: "all" });
}

/** Phones: the same list behind one button that names the page you're on. */
export function MobileNav() {
  const current = usePathname();
  const page = DOCS_PAGES.find((p) => p.href === current);
  return (
    // key: a new page closes the menu.
    <details key={current} className={styles.mobileNav} onToggle={revealGroups}>
      <summary>
        <ChevronRight aria-hidden="true" />
        Docs menu
        {page && <span className={styles.summaryMuted}>{page.title}</span>}
      </summary>
      <nav aria-label="Docs">
        <Groups current={current} />
      </nav>
    </details>
  );
}

/** Previous and next page, in the sidebar's order. */
export function Pager() {
  const current = usePathname();
  const index = DOCS_PAGES.findIndex((p) => p.href === current);
  if (index === -1) return null;
  const prev = DOCS_PAGES[index - 1];
  const next = DOCS_PAGES[index + 1];
  return (
    <nav className={styles.pager} aria-label="Previous and next page">
      {prev && (
        <Link href={prev.href} className={styles.pagerLink} data-dir="prev">
          <span className={styles.pagerDir}>
            <ArrowLeft aria-hidden="true" /> Previous
          </span>
          <span className={styles.pagerTitle}>{prev.title}</span>
        </Link>
      )}
      {next && (
        <Link href={next.href} className={styles.pagerLink} data-dir="next">
          <span className={styles.pagerDir}>
            Next <ArrowRight aria-hidden="true" />
          </span>
          <span className={styles.pagerTitle}>{next.title}</span>
        </Link>
      )}
    </nav>
  );
}
