"use client";

import { useLayoutEffect } from "react";
import { usePathname } from "next/navigation";
import gsap from "gsap";
import { MOTION } from "./motion";
import { whenCurtainClear } from "../_transition/curtainState";

// How many of the article's first blocks rise in; the rest simply appear.
const ANIMATED = 10;

/**
 * The page entrance: the title, intro and first blocks rise in, one after another,
 * on first load and on every move to another docs page.
 * On first load the layout's inline script hides the article (data-motion) before
 * it paints, so nothing flashes; it also shows it again after 3s if this never runs.
 */
export default function PageEnter({ shellId }) {
  const pathname = usePathname();

  useLayoutEffect(() => {
    const shell = document.getElementById(shellId);
    const article = shell?.querySelector("article");
    if (!article) return;
    window.__docsMotionReady = true;
    const mm = gsap.matchMedia();
    mm.add({ calm: "(prefers-reduced-motion: no-preference)", reduce: "(prefers-reduced-motion: reduce)" }, ({ conditions }) => {
      if (conditions.reduce) return;
      const { duration, stagger, ease, y } = MOTION.enter;
      const blocks = [...article.children].slice(0, ANIMATED);
      gsap.set(blocks, { autoAlpha: 0, y });
      // Arriving through the page transition, rise in as the curtain lifts.
      return whenCurtainClear(() => gsap.to(blocks, { autoAlpha: 1, y: 0, duration, stagger, ease, clearProps: "all" }));
    });
    // The tween now holds the first blocks hidden; let the rest of the page show.
    shell.removeAttribute("data-motion");
    return () => mm.revert();
  }, [pathname, shellId]);

  return null;
}
