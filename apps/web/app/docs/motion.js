"use client";

import { useLayoutEffect } from "react";
import gsap from "gsap";

// Docs motion (GSAP). A touch slower than the dashboard's interface feedback,
// because it accompanies reading, not clicking: entrances ~0.7s, markers ~0.55s.
export const MOTION = {
  enter: { duration: 0.7, stagger: 0.07, ease: "power3.out", y: 14 },
  glide: { duration: 0.55, ease: "power3.inOut" },
  menu: { duration: 0.45, stagger: 0.04, ease: "power2.out", y: -6 },
};

export const reducedMotion = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * Glides `markerRef` to the element in `listRef` matching `activeSelector`
 * whenever `key` changes. The list must be the marker's offset parent.
 * `inset` trims the marker at the top and bottom (px).
 * The first placement (and every placement under reduced motion) is instant.
 */
export function useGlideMarker(listRef, markerRef, activeSelector, key, inset = 0) {
  useLayoutEffect(() => {
    const list = listRef.current;
    const marker = markerRef.current;
    if (!list || !marker) return;
    const active = list.querySelector(activeSelector);
    if (!active) {
      gsap.set(marker, { autoAlpha: 0 });
      return;
    }
    const y = active.offsetTop + inset;
    gsap.set(marker, { height: active.offsetHeight - inset * 2 });
    if (marker.dataset.placed !== "true" || reducedMotion()) {
      gsap.set(marker, { y, autoAlpha: 1 });
      marker.dataset.placed = "true";
    } else {
      gsap.to(marker, { y, autoAlpha: 1, ...MOTION.glide, overwrite: "auto" });
    }
  }, [listRef, markerRef, activeSelector, key, inset]);
}
