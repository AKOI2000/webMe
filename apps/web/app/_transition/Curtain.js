"use client";

import { useEffect, useRef } from "react";
import { usePathname, useRouter } from "next/navigation";
import gsap from "gsap";
import Logo from "../dashboard/Logo";
import styles from "./curtain.module.scss";

// The page transition. A page that wants one (the landing page) dispatches
// `whoslooking:leave` with the destination instead of navigating: the curtain
// rises over it, the route changes underneath, and the curtain lifts off the new
// page. It lives in the root layout, so it survives the change of route.
// Pages only ask for it when `window.__curtainReady` is set and reduced motion is off.
const COVER = { duration: 0.65, ease: "power3.inOut" };
const LIFT = { duration: 0.75, ease: "power3.inOut" };
const FALLBACK_MS = 5000; // lift anyway if the route never changes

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

    const onLeave = (event) => {
      if (covered.current) return;
      covered.current = true;
      const href = event.detail;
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

    window.__curtainReady = true;
    window.addEventListener("whoslooking:leave", onLeave);
    return () => {
      window.__curtainReady = false;
      window.removeEventListener("whoslooking:leave", onLeave);
      clearTimeout(fallback.current);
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
