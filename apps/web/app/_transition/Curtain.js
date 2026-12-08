"use client";

import { useEffect, useRef } from "react";
import { usePathname, useRouter } from "next/navigation";
import gsap from "gsap";
import Logo from "../dashboard/Logo";
import { CURTAIN_LIFT } from "./curtainState";
import styles from "./curtain.module.scss";

// The page transition, for moving between the public sections of the site: the
// home page, the docs and the sign-in pages, and between them and the dashboard. A plain
// click on a link to another section raises the curtain, the route changes
// underneath, and the curtain lifts off the new page. Moves inside one section
// (docs page to docs page) stay instant: people make those all the time.
// It lives in the root layout, so it survives the change of route.
const COVER = { duration: 0.65, ease: "power3.inOut" };
const LIFT = { duration: 0.75, ease: "power3.inOut" };
const FALLBACK_MS = 5000; // lift anyway if the route never changes

/** @param {string} path */
function sectionOf(path) {
  if (path === "/") return "home";
  if (path.startsWith("/docs")) return "docs";
  if (/^\/(sign-in|sign-up|forgot-password|reset-password)(\/|$)/.test(path)) return "auth";
  if (path.startsWith("/dashboard")) return "app";
  return "other";
}
const PUBLIC = new Set(["home", "docs", "auth"]);

export default function Curtain() {
  const ref = useRef(null);
  const covered = useRef(false);
  const fallback = useRef(0);
  const liftRef = useRef(null);
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    const el = ref.current;
    gsap.set(el, { yPercent: 100 });

    const lift = () => {
      clearTimeout(fallback.current);
      window.__curtainBusy = false;
      window.dispatchEvent(new Event(CURTAIN_LIFT));
      gsap
        .timeline({
          onComplete: () => {
            gsap.set(el, { autoAlpha: 0, yPercent: 100 });
            covered.current = false;
          },
        })
        .to(el.firstChild, { autoAlpha: 0, y: -10, duration: 0.3, ease: "power2.out" })
        .to(el, { yPercent: -100, ...LIFT }, "-=0.1");
    };
    liftRef.current = lift;

    const cover = (href) => {
      covered.current = true;
      window.__curtainBusy = true;
      router.prefetch(href);
      gsap
        .timeline()
        .fromTo(el, { autoAlpha: 1, yPercent: 100 }, { yPercent: 0, ...COVER })
        .fromTo(el.firstChild, { autoAlpha: 0, y: 12 }, { autoAlpha: 1, y: 0, duration: 0.45, ease: "power3.out" }, "-=0.25")
        .add(() => {
          router.push(href);
          fallback.current = setTimeout(lift, FALLBACK_MS);
        });
    };

    // Capture phase on window: runs before React hands the click to next/link,
    // which then sees the click handled and leaves the navigation to us.
    const onClick = (event) => {
      if (covered.current || event.defaultPrevented || event.button !== 0) return;
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = event.target.closest?.("a[href]");
      if (!link || (link.target && link.target !== "_self") || link.hasAttribute("download")) return;
      const url = new URL(link.href, location.href);
      if (url.origin !== location.origin) return;
      const from = sectionOf(location.pathname);
      const to = sectionOf(url.pathname);
      // From a public page to any other section; from the dashboard out to a public page.
      if (to === from || to === "other" || (!PUBLIC.has(from) && !(from === "app" && PUBLIC.has(to)))) return;
      if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      event.preventDefault();
      cover(url.pathname + url.search + url.hash);
    };

    window.addEventListener("click", onClick, true);
    return () => {
      window.removeEventListener("click", onClick, true);
      clearTimeout(fallback.current);
      window.__curtainBusy = false;
    };
  }, [router]);

  // The new route has rendered: lift the curtain off it.
  useEffect(() => {
    if (covered.current) liftRef.current?.();
  }, [pathname]);

  return (
    <div ref={ref} className={styles.curtain} aria-hidden="true">
      <span className={styles.mark}>
        <Logo className={styles.logo} />
        whosLooking
      </span>
    </div>
  );
}
