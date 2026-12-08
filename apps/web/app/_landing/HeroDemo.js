"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import gsap from "gsap";
import { SplitText } from "gsap/SplitText";
import { whenCurtainClear } from "../_transition/curtainState";
import { FileCode2 } from "lucide-react";
import styles from "../landing.module.scss";

// Example visits for the hero panel. Labelled as an example on the page.
const POOL = [
  { path: "/pricing", source: "Google", country: "Nigeria" },
  { path: "/docs/install", source: "GitHub", country: "Germany" },
  { path: "/blog/cookieless-analytics", source: "Direct / None", country: "United States" },
  { path: "/", source: "Hacker News", country: "United Kingdom" },
  { path: "/changelog", source: "X (Twitter)", country: "Canada" },
  { path: "/docs/api", source: "Newsletter", country: "Kenya" },
  { path: "/features", source: "DuckDuckGo", country: "Netherlands" },
  { path: "/about", source: "LinkedIn", country: "Ghana" },
];
const AGES = ["now", "9s", "31s", "1m"];
const COUNTS = [4, 5, 4, 6, 5, 7, 6, 5];
const ROW = 60; // matches --row in landing.module.scss

// The intro plays once, at the docs' unhurried pace; then a visit arrives every few seconds.
const INTRO = { ease: "power3.out" };
const ARRIVE = { duration: 0.6, ease: "power3.out" };
const EVERY_MS = 4200;

gsap.registerPlugin(SplitText);

const reduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * The hero's signature: the one line you add, and visits arriving because of it.
 * @param {{ src: string, rootId: string }} props  src: the script's address
 */
export default function HeroDemo({ src, rootId }) {
  const [visits, setVisits] = useState(() => POOL.slice(0, 4).map((v, i) => ({ ...v, id: i })));
  const [count, setCount] = useState(4);
  const listRef = useRef(null);
  const panelRef = useRef(null);
  const nextRef = useRef(4);
  const arriving = useRef(false);

  // The intro: the headline rises line by line, the sentence and actions settle out
  // of a soft blur; then the panel, the line being written, the visits, the count.
  useLayoutEffect(() => {
    const root = document.getElementById(rootId);
    window.__landingMotionReady = true;
    if (reduced()) {
      root?.removeAttribute("data-motion");
      return;
    }
    // Arriving by a client-side link, the inline pre-paint script never ran:
    // hide the hero here instead (still before paint, this is a layout effect).
    root?.setAttribute("data-motion", "");
    let tl;
    let split;
    let cancelled = false;
    let stopWaiting = () => {};

    const play = () => {
      if (cancelled || !root) return;
      const panel = panelRef.current;
      const title = root.querySelector("[data-hero-title]");
      const rest = root.querySelectorAll("[data-hero-text] > :not([data-hero-title])");
      // The headline, line by line: each line rises out of its own mask. The mask
      // keeps a little room below the baseline so descenders are never cut.
      split = SplitText.create(title, { type: "lines", mask: "lines" });
      gsap.set(split.masks, { paddingBottom: "0.14em", marginBottom: "-0.14em" });
      const counter = { value: 0 };
      tl = gsap.timeline({ defaults: INTRO });
      tl.set(title, { autoAlpha: 1 })
        .fromTo(split.lines, { yPercent: 118, rotation: 2.5, transformOrigin: "0% 100%" }, { yPercent: 0, rotation: 0, duration: 1.15, ease: "power4.out", stagger: 0.11 })
        .fromTo(rest, { autoAlpha: 0, y: 14, filter: "blur(6px)" }, { autoAlpha: 1, y: 0, filter: "blur(0px)", duration: 0.9, stagger: 0.1 }, "-=0.75")
        .fromTo(panel, { autoAlpha: 0, y: 28 }, { autoAlpha: 1, y: 0, duration: 1 }, "-=0.7")
        .fromTo(panel.querySelector("[data-snippet] code"), { clipPath: "inset(0 100% 0 0)" }, { clipPath: "inset(0 0% 0 0)", duration: 0.9, ease: "power2.inOut", clearProps: "clipPath" }, "-=0.45")
        .fromTo(listRef.current.children, { autoAlpha: 0, y: 10 }, { autoAlpha: 1, y: 0, duration: 0.6, stagger: 0.12 }, "-=0.2")
        .fromTo(
          counter,
          { value: 0 },
          {
            value: 4,
            duration: 0.8,
            ease: "power2.out",
            onUpdate: () => setCount(Math.round(counter.value)),
          },
          "<"
        );
      tl.eventCallback("onComplete", () => {
        split.revert();
        gsap.set([title, ...rest, panel], { clearProps: "all" });
      });
      // The timeline has set every start state; the pre-paint guard can go.
      root.removeAttribute("data-motion");
    };

    // Lines are measured, so split once the fonts are in (normally already).
    // ...and, arriving through the page transition, once the curtain starts to lift.
    const start = () => (stopWaiting = whenCurtainClear(play));
    if (document.fonts) document.fonts.ready.then(start);
    else start();
    return () => {
      cancelled = true;
      stopWaiting();
      tl?.kill();
      split?.revert();
    };
  }, [rootId]);

  // A new visit every few seconds, only while the panel is on screen and the tab is visible.
  useEffect(() => {
    if (reduced()) return;
    let visible = false;
    const observer = new IntersectionObserver(([entry]) => (visible = entry.isIntersecting));
    observer.observe(panelRef.current);
    const timer = setInterval(() => {
      if (!visible || document.hidden || arriving.current) return;
      const n = nextRef.current++;
      arriving.current = true;
      setVisits((v) => [{ ...POOL[n % POOL.length], id: n }, ...v]);
      setCount(COUNTS[n % COUNTS.length]);
    }, EVERY_MS);
    return () => {
      clearInterval(timer);
      observer.disconnect();
    };
  }, []);

  // After a visit is added at the top: everything slides down one row, the new one
  // fades in, and the row pushed past the bottom is dropped.
  useLayoutEffect(() => {
    if (!arriving.current || visits.length <= 4) return;
    const rows = [...listRef.current.children];
    const tl = gsap.timeline({
      onComplete: () => {
        arriving.current = false;
        setVisits((v) => v.slice(0, 4));
      },
    });
    tl.fromTo(rows, { y: -ROW }, { y: 0, ...ARRIVE, clearProps: "transform" }).fromTo(rows[0], { autoAlpha: 0 }, { autoAlpha: 1, ...ARRIVE, clearProps: "all" }, "<");
    return () => tl.kill();
  }, [visits]);

  return (
    <div ref={panelRef} className={styles.demo} aria-label="Example: a visit arriving after the script is added" role="figure">
      <div className={styles.demoHead}>
        <span className={styles.file}>
          <FileCode2 aria-hidden="true" />
          index.html
        </span>
        <span>One line in the head</span>
      </div>
      <div className={styles.snippet} data-snippet>
        <code>
          <span className={styles.tag}>&lt;script defer src=&quot;</span>
          {src}/t.js
          <span className={styles.tag}>&quot; data-key=&quot;</span>
          <span className={styles.key}>pk_live_8Kd2…</span>
          <span className={styles.tag}>&quot;&gt;&lt;/script&gt;</span>
        </code>
      </div>
      <div className={styles.liveHead}>
        <span className={styles.liveLabel}>Right now</span>
        <span className={styles.count} aria-live="off">
          <strong>{count}</strong>visitors
        </span>
      </div>
      <ul ref={listRef} className={styles.rows}>
        {visits.map((visit, index) => (
          <li key={visit.id} className={styles.row}>
            <span className={styles.path}>{visit.path}</span>
            <span className={styles.source}>{visit.source}</span>
            <span className={styles.country}>{visit.country}</span>
            <span className={styles.when}>{AGES[Math.min(index, AGES.length - 1)]}</span>
          </li>
        ))}
      </ul>
      <p className={styles.demoFoot}>Example data. Your own visits appear here within seconds.</p>
    </div>
  );
}
