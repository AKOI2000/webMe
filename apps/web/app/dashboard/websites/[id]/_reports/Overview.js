"use client";

import { useState } from "react";
import { TrendingDown, TrendingUp } from "lucide-react";
import { METRICS, describeChange } from "@/lib/format";
import TrendChart from "./TrendChart";
import styles from "./reports.module.scss";

/**
 * The five headline numbers. Each tile also picks what the chart shows,
 * so the chart is always one series on one axis.
 */
export default function Overview({ current, previous, points, compareLabel, unitLabel }) {
  const [metricId, setMetricId] = useState("visitors");
  const metric = METRICS.find((m) => m.id === metricId);

  return (
    <section className={styles.overview} aria-labelledby="overview-heading">
      <h2 id="overview-heading" className={styles.srOnly}>Overview</h2>
      <div className={styles.tiles}>
        {METRICS.map((m) => {
          const change = describeChange(m, current[m.id], previous[m.id]);
          const Icon = change?.direction === "down" ? TrendingDown : TrendingUp;
          return (
            <button key={m.id} type="button" className={styles.tile} aria-pressed={m.id === metricId} onClick={() => setMetricId(m.id)}>
              <span className={styles.tileLabel}>{m.label}</span>
              <span className={styles.tileValue}>{m.format(current[m.id])}</span>
              {change ? (
                <span className={styles.delta} data-good={change.good == null ? undefined : String(change.good)}>
                  {change.direction !== "flat" && <Icon aria-hidden="true" />}
                  {change.text}
                  <span className={styles.srOnly}> {compareLabel}</span>
                </span>
              ) : (
                <span className={styles.delta}>No earlier data</span>
              )}
            </button>
          );
        })}
      </div>
      <p className={styles.compare}>Changes are {compareLabel}.</p>
      <TrendChart points={points} metric={metric} unitLabel={unitLabel} />
    </section>
  );
}
