"use client";

import { useId, useRef, useState } from "react";
import { formatCount } from "@/lib/format";
import styles from "./reports.module.scss";

/**
 * A ranked list with optional tabs (e.g. Pages: Top, Entry, Exit). Each row's
 * wash is its share of the top row.
 * @param {{ title: string, tabs: { id: string, label: string, column: string, value: string, rows: { label: string, value: number }[], empty: string }[] }} props
 */
export default function Breakdown({ title, tabs }) {
  const [activeId, setActiveId] = useState(tabs[0].id);
  const id = useId();
  const tabRefs = useRef({});
  const active = tabs.find((t) => t.id === activeId) ?? tabs[0];
  const max = Math.max(1, ...active.rows.map((r) => r.value));

  function onKeyDown(event, index) {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
    if (!step) return;
    const next = tabs[(index + step + tabs.length) % tabs.length];
    setActiveId(next.id);
    tabRefs.current[next.id]?.focus();
  }

  return (
    <section className={styles.panel} aria-labelledby={`${id}-title`}>
      <div className={styles.panelHead}>
        <h2 id={`${id}-title`} className={styles.panelTitle}>{title}</h2>
        {tabs.length > 1 && (
          <div className={styles.panelTabs} role="tablist" aria-label={title}>
            {tabs.map((tab, index) => (
              <button
                key={tab.id}
                ref={(el) => (tabRefs.current[tab.id] = el)}
                type="button"
                role="tab"
                id={`${id}-tab-${tab.id}`}
                aria-selected={tab.id === active.id}
                aria-controls={`${id}-panel`}
                tabIndex={tab.id === active.id ? 0 : -1}
                className={styles.panelTab}
                onClick={() => setActiveId(tab.id)}
                onKeyDown={(e) => onKeyDown(e, index)}
              >
                {tab.label}
              </button>
            ))}
          </div>
        )}
      </div>

      <div id={`${id}-panel`} role={tabs.length > 1 ? "tabpanel" : undefined} aria-labelledby={tabs.length > 1 ? `${id}-tab-${active.id}` : undefined}>
        {active.rows.length ? (
          <table className={styles.rank}>
            <thead>
              <tr>
                <th scope="col">{active.column}</th>
                <th scope="col">{active.value}</th>
              </tr>
            </thead>
            <tbody>
              {active.rows.map((row) => (
                <tr key={row.label} style={{ "--share": row.value / max }}>
                  <th scope="row" title={row.label}>
                    <span>{row.label}</span>
                  </th>
                  <td>{formatCount(row.value)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className={styles.empty}>{active.empty}</p>
        )}
      </div>
    </section>
  );
}
