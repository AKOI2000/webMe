"use client";

import { useId, useLayoutEffect, useRef, useState } from "react";
import Link from "next/link";
import CodePanel from "./CodePanel";
import styles from "../landing.module.scss";

/**
 * One tab per way of building a site; each shows the file, the line and its guide.
 * The selected tab is a second, amber copy of the strip, clipped to that tab: moving
 * the clip slides the colour from one tab to the next with no colour mismatch.
 * @param {{ setups: { id: string, label: string, title: string, where: string, file: string, code: string, highlight: string, guide: string }[] }} props
 */
export default function SetupTabs({ setups }) {
  const [activeId, setActiveId] = useState(setups[0].id);
  const id = useId();
  const tabRefs = useRef({});
  const layerRef = useRef(null);
  const active = setups.find((s) => s.id === activeId);

  // Clip the amber layer to the selected tab; again whenever the strip changes size.
  useLayoutEffect(() => {
    const layer = layerRef.current;
    const tab = tabRefs.current[activeId];
    if (!layer || !tab) return;
    const place = () => {
      const right = layer.offsetWidth - (tab.offsetLeft + tab.offsetWidth);
      layer.style.clipPath = `inset(0 ${right}px 0 ${tab.offsetLeft}px round 999px)`;
    };
    place();
    // The first placement is instant; moves after it slide.
    const frame = requestAnimationFrame(() => layer.setAttribute("data-ready", ""));
    const observer = new ResizeObserver(place);
    observer.observe(layer);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, [activeId]);

  function onKeyDown(event, index) {
    const step = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
    if (!step) return;
    event.preventDefault();
    const next = setups[(index + step + setups.length) % setups.length];
    setActiveId(next.id);
    tabRefs.current[next.id]?.focus();
  }

  return (
    <div className={styles.setup}>
      <div className={styles.tabs}>
        <div className={styles.tabTrack}>
          <div className={styles.tabList} role="tablist" aria-label="How your site is built">
            {setups.map((setup, index) => (
              <button
                key={setup.id}
                ref={(el) => (tabRefs.current[setup.id] = el)}
                type="button"
                role="tab"
                id={`${id}-tab-${setup.id}`}
                aria-selected={setup.id === activeId}
                aria-controls={`${id}-panel`}
                tabIndex={setup.id === activeId ? 0 : -1}
                className={styles.tab}
                onClick={() => setActiveId(setup.id)}
                onKeyDown={(e) => onKeyDown(e, index)}
              >
                {setup.label}
              </button>
            ))}
          </div>
          <div ref={layerRef} className={styles.tabList} data-layer aria-hidden="true">
            {setups.map((setup) => (
              <span key={setup.id} className={styles.tab}>
                {setup.label}
              </span>
            ))}
          </div>
        </div>
      </div>
      <div id={`${id}-panel`} role="tabpanel" aria-labelledby={`${id}-tab-${active.id}`} className={styles.setupBody}>
        <div key={active.id} className={styles.setupText}>
          <h3 className={styles.setupTitle}>{active.title}</h3>
          <p className={styles.setupWhere}>{active.where}</p>
          <Link href={active.guide} className={styles.textLink}>
            Read the {active.label} guide
          </Link>
        </div>
        <CodePanel key={active.id} file={active.file} code={active.code} highlight={active.highlight} />
      </div>
    </div>
  );
}
