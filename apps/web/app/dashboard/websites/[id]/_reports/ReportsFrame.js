"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CalendarRange, Globe, LaptopMinimal } from "lucide-react";
import styles from "./reports.module.scss";

const ENVIRONMENTS = [
  { id: "production", label: "Production", Icon: Globe },
  { id: "development", label: "Development", Icon: LaptopMinimal },
];

/**
 * The filter row (date range, environment) and the reports it scopes. Filters
 * live in the URL. While new numbers load, the old ones stay in place, dimmed.
 * Used by Reports and Events. `status` goes at the end of the row.
 */
export default function ReportsFrame({ basePath, presets, preset, first, last, today, env, extra = {}, status, children }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [customOpen, setCustomOpen] = useState(preset === "custom");
  const rangeParams = preset === "custom" ? { from: first, to: last } : { range: preset };

  function go(params) {
    // `extra` keeps page-specific params (e.g. the selected event) across filter changes.
    startTransition(() => router.push(`${basePath}?${new URLSearchParams({ ...params, ...extra })}`, { scroll: false }));
  }

  function applyCustom(event) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    let [from, to] = [String(data.get("from")), String(data.get("to"))];
    if (from > to) [from, to] = [to, from];
    go({ from, to, env });
  }

  return (
    <>
      <div className={styles.filters}>
        <div className={styles.segmented} role="group" aria-label="Date range">
          {presets.map((p) => (
            <button
              key={p.id}
              type="button"
              className={styles.segment}
              aria-pressed={!customOpen && preset === p.id}
              onClick={() => {
                setCustomOpen(false);
                go({ range: p.id, env });
              }}
            >
              {p.label}
            </button>
          ))}
          <button
            type="button"
            className={styles.segment}
            aria-pressed={customOpen}
            aria-expanded={customOpen}
            aria-controls="custom-range"
            onClick={() => setCustomOpen((open) => !open)}
          >
            <CalendarRange aria-hidden="true" />
            Custom
          </button>
        </div>

        <div className={styles.segmented} role="group" aria-label="Environment">
          {ENVIRONMENTS.map(({ id, label, Icon }) => (
            <button key={id} type="button" className={styles.segment} aria-pressed={env === id} onClick={() => go({ ...rangeParams, env: id })}>
              <Icon aria-hidden="true" />
              {label}
            </button>
          ))}
        </div>

        {pending && <span className={styles.loading} role="status" aria-label="Loading reports" />}

        {/* How fresh the numbers are (Freshness), at the end of the row. */}
        {status}
      </div>

      {customOpen && (
        <form id="custom-range" className={styles.customRange} onSubmit={applyCustom}>
          <label className={styles.dateField}>
            <span>From</span>
            <input type="date" name="from" defaultValue={first} max={today} required />
          </label>
          <label className={styles.dateField}>
            <span>To</span>
            <input type="date" name="to" defaultValue={last} max={today} required />
          </label>
          <button type="submit" className={styles.apply}>
            Show
          </button>
        </form>
      )}

      <div className={styles.frame} data-pending={pending || undefined} aria-busy={pending}>
        {children}
      </div>
    </>
  );
}
