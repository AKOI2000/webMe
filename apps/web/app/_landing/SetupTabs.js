"use client";

import { useId, useRef, useState } from "react";
import Link from "next/link";
import CodePanel from "./CodePanel";
import styles from "../landing.module.scss";

/**
 * One tab per way of building a site; each shows the file, the line and its guide.
 * @param {{ setups: { id: string, label: string, title: string, where: string, file: string, code: string, highlight: string, guide: string }[] }} props
 */
export default function SetupTabs({ setups }) {
  const [activeId, setActiveId] = useState(setups[0].id);
  const id = useId();
  const tabRefs = useRef({});
  const active = setups.find((s) => s.id === activeId);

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
      <div className={styles.tabs} role="tablist" aria-label="How your site is built">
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
      <div id={`${id}-panel`} role="tabpanel" aria-labelledby={`${id}-tab-${active.id}`} className={styles.setupBody}>
        <div className={styles.setupText}>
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
