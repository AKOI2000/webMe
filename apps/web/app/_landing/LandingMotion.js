"use client";

import { useLayoutEffect } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);

// Scroll motion for the landing page, at the docs' unhurried pace.
// - Reveal once: each [data-reveal] block rises in as it enters, in batches.
// - Internal links leave through the page-transition curtain.
// - The one scroll-linked piece: the example report draws its line and bars
//   as it scrolls into view, and its figures count up once.
// Everything here runs only without reduced motion; with scripting off or
// reduced motion on, the page is simply all there.
const REVEAL = { duration: 0.8, ease: "power3.out", stagger: 0.09, y: 22 };

function format(value, decimals) {
  return value.toLocaleString("en-US", { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
}

/** @param {{ rootId: string }} props */
export default function LandingMotion({ rootId }) {
  useLayoutEffect(() => {
    const root = document.getElementById(rootId);
    if (!root) return;

    // The top bar is clear over the hero and gains its rule once the page moves.
    const bar = root.querySelector("[data-bar]");
    const scrolled = ScrollTrigger.create({
      start: 0,
      end: "max",
      onUpdate: (self) => bar?.toggleAttribute("data-scrolled", self.scroll() > 8),
    });
    bar?.toggleAttribute("data-scrolled", window.scrollY > 8);

    const mm = gsap.matchMedia();
    mm.add("(prefers-reduced-motion: no-preference)", () => {
      const items = gsap.utils.toArray(root.querySelectorAll("[data-reveal]"));
      gsap.set(items, { autoAlpha: 0, y: REVEAL.y });
      ScrollTrigger.batch(items, {
        start: "top 88%",
        once: true,
        onEnter: (batch) =>
          gsap.to(batch, {
            autoAlpha: 1,
            y: 0,
            duration: REVEAL.duration,
            ease: REVEAL.ease,
            stagger: REVEAL.stagger,
            overwrite: true,
            clearProps: "transform,opacity,visibility",
          }),
      });

      const restore = [];
      const report = root.querySelector("[data-report]");
      if (report) {
        const line = report.querySelector("[data-line]");
        const length = line.getTotalLength();
        gsap
          .timeline({
            defaults: { ease: "none" },
            scrollTrigger: { trigger: report, start: "top 78%", end: "center 50%", scrub: 0.8 },
          })
          .fromTo(line, { strokeDasharray: length, strokeDashoffset: length }, { strokeDashoffset: 0, duration: 1 })
          .fromTo(report.querySelector("[data-area]"), { opacity: 0 }, { opacity: 1, duration: 0.5 }, 0.4)
          .fromTo(report.querySelectorAll("[data-bar-fill]"), { scaleX: 0 }, { scaleX: (i, el) => el.dataset.barFill, duration: 0.5, stagger: 0.04 }, 0.2);

        report.querySelectorAll("[data-count]").forEach((el) => {
          const final = el.textContent;
          const target = parseFloat(final.replace(/,/g, ""));
          const decimals = final.includes(".") ? final.split(".")[1].replace(/\D/g, "").length : 0;
          const suffix = final.replace(/[\d.,]/g, "");
          const counter = { value: 0 };
          el.textContent = format(0, decimals) + suffix;
          restore.push(() => (el.textContent = final));
          ScrollTrigger.create({
            trigger: el,
            start: "top 85%",
            once: true,
            onEnter: () =>
              gsap.to(counter, {
                value: target,
                duration: 1.4,
                ease: "power2.out",
                onUpdate: () => (el.textContent = format(counter.value, decimals) + suffix),
                onComplete: () => (el.textContent = final),
              }),
          });
        });
      }
      return () => restore.forEach((fn) => fn());
    });

    // Page transition: internal links leave through the curtain (app/_transition).
    // Only a plain left click on a link to another page of this site; never with a
    // modifier key, a new tab, a download, reduced motion, or no curtain mounted.
    const onClick = (event) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = event.target.closest?.("a[href]");
      if (!link || link.target === "_blank" || link.hasAttribute("download")) return;
      const url = new URL(link.href, location.href);
      if (url.origin !== location.origin || url.pathname === location.pathname) return;
      if (!window.__curtainReady || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      event.preventDefault(); // next/link then leaves the navigation to the curtain
      window.dispatchEvent(new CustomEvent("whoslooking:leave", { detail: url.pathname + url.search + url.hash }));
    };
    root.addEventListener("click", onClick);

    // Web fonts change heights; measure again once they are in.
    document.fonts?.ready.then(() => ScrollTrigger.refresh());

    return () => {
      mm.revert();
      scrolled.kill();
      root.removeEventListener("click", onClick);
    };
  }, [rootId]);

  return null;
}
