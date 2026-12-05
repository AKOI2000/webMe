"use client";

import { useId, useState } from "react";
import { METRICS } from "@/lib/format";
import styles from "./reports.module.scss";

const DURATION_STEPS = [5, 10, 15, 30, 60, 120, 300, 600, 900, 1800, 3600, 7200];

function niceStep(raw) {
  const power = 10 ** Math.floor(Math.log10(raw));
  const f = raw / power;
  return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * power;
}

/** A y-axis with about four clean steps for this metric. */
function axis(max, metric) {
  if (metric.rate) {
    const step = niceStep(Math.max(max, 0.04) / 4);
    const top = Math.min(1, step * Math.ceil(Math.max(max, 0.04) / step));
    return { top, ticks: range(top, step) };
  }
  if (metric.id === "avgDuration") {
    const step = DURATION_STEPS.find((s) => s * 4 >= max) ?? 3600 * Math.ceil(max / 14400);
    return { top: step * Math.max(1, Math.ceil(max / step)), ticks: range(step * Math.max(1, Math.ceil(max / step)), step) };
  }
  const step = Math.max(1, niceStep(Math.max(max, 4) / 4));
  const top = step * Math.ceil(Math.max(max, 4) / step);
  return { top, ticks: range(top, step) };
}

function range(top, step) {
  const ticks = [];
  for (let v = 0; v <= top + step / 1000; v += step) ticks.push(v);
  return ticks;
}

/**
 * One series over time: a 2px line over a 10% wash, a crosshair that snaps to
 * the nearest point, the same readout from the keyboard, and a table view.
 */
export default function TrendChart({ points, metric, unitLabel }) {
  const [active, setActive] = useState(null);
  const id = useId();
  const n = points.length;
  const values = points.map((p) => p[metric.id]);
  const { top, ticks } = axis(Math.max(0, ...values.filter((v) => v != null)), metric);

  const x = (i) => (n === 1 ? 50 : (i / (n - 1)) * 100);
  const y = (v) => 100 - (v / top) * 100;

  // Rates have no value for buckets without visits: leave a gap there.
  const partial = n > 1 && points[n - 1].partial;
  const settled = partial ? values.slice(0, -1) : values;
  const segments = [];
  settled.forEach((v, i) => {
    if (v == null) return segments.push(null);
    if (!segments.at(-1)) segments.push([]);
    segments.at(-1).push([x(i), y(v)]);
  });
  const runs = segments.filter(Boolean);
  const line = runs.map((run) => `M${run.map(([a, b]) => `${a},${b}`).join("L")}`).join("");
  const soft = partial && values[n - 2] != null && values[n - 1] != null ? `M${x(n - 2)},${y(values[n - 2])}L${x(n - 1)},${y(values[n - 1])}` : "";
  const area = [...runs, ...(soft ? [[[x(n - 2), y(values[n - 2])], [x(n - 1), y(values[n - 1])]]] : [])].map((run) => `M${run[0][0]},100L${run.map(([a, b]) => `${a},${b}`).join("L")}L${run.at(-1)[0]},100Z`).join("");
  const lastIndex = values.findLastIndex((v) => v != null);
  const shown = active ?? null;
  const labelEvery = Math.max(1, Math.ceil(n / 7));

  function pick(clientX, rect) {
    const rel = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
    setActive(n === 1 ? 0 : Math.round(rel * (n - 1)));
  }

  function onKeyDown(event) {
    const moves = { ArrowLeft: -1, ArrowRight: 1, Home: -Infinity, End: Infinity };
    if (event.key === "Escape") return setActive(null);
    if (!(event.key in moves)) return;
    event.preventDefault();
    setActive((i) => Math.min(n - 1, Math.max(0, (i ?? lastIndex) + moves[event.key])));
  }

  const point = shown != null ? points[shown] : null;
  const pointValue = point ? point[metric.id] : null;
  const edge = shown == null ? "" : x(shown) < 15 ? "start" : x(shown) > 85 ? "end" : "";

  return (
    <div className={styles.chart}>
      <div className={styles.chartGrid}>
        <div className={styles.yAxis} aria-hidden="true">
          {ticks.map((t) => (
            <span key={t} style={{ "--y": `${y(t)}%` }}>
              {metric.format(t)}
            </span>
          ))}
        </div>

        <div
          className={styles.plot}
          tabIndex={0}
          role="group"
          aria-label={`${metric.label} by ${unitLabel}. Use the arrow keys to read each ${unitLabel}.`}
          aria-describedby={`${id}-readout`}
          onPointerMove={(e) => pick(e.clientX, e.currentTarget.getBoundingClientRect())}
          onPointerDown={(e) => pick(e.clientX, e.currentTarget.getBoundingClientRect())}
          onPointerLeave={(e) => e.pointerType === "mouse" && setActive(null)}
          onKeyDown={onKeyDown}
          onFocus={() => setActive((i) => i ?? lastIndex)}
          onBlur={() => setActive(null)}
        >
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" className={styles.svg} aria-hidden="true">
            {ticks.map((t) => (
              <line key={t} x1="0" x2="100" y1={y(t)} y2={y(t)} className={t === 0 ? styles.baseline : styles.gridline} vectorEffect="non-scaling-stroke" />
            ))}
            <path d={area} className={styles.area} />
            <path d={line} className={styles.line} vectorEffect="non-scaling-stroke" />
            {soft && <path d={soft} className={styles.lineSoft} vectorEffect="non-scaling-stroke" />}
          </svg>

          {lastIndex >= 0 && shown == null && (
            <span className={styles.dot} style={{ "--x": `${x(lastIndex)}%`, "--y": `${y(values[lastIndex])}%` }} aria-hidden="true" />
          )}

          {point && (
            <>
              <span className={styles.crosshair} style={{ "--x": `${x(shown)}%` }} aria-hidden="true" />
              {pointValue != null && <span className={styles.dot} style={{ "--x": `${x(shown)}%`, "--y": `${y(pointValue)}%` }} aria-hidden="true" />}
              <div className={styles.tooltip} data-edge={edge || undefined} style={{ "--x": `${x(shown)}%` }} aria-hidden="true">
                <strong>{metric.format(pointValue)}</strong>
                <span>{point.full}</span>
              </div>
            </>
          )}
        </div>

        <div className={styles.xAxis} aria-hidden="true">
          {points.map((p, i) =>
            i % labelEvery === 0 || (n > 1 && i === n - 1 && (n - 1) % labelEvery > labelEvery / 2) ? (
              <span key={p.key} style={{ "--x": `${x(i)}%` }} data-edge={i === 0 ? "start" : i === n - 1 ? "end" : undefined}>
                {p.label}
              </span>
            ) : null
          )}
        </div>
      </div>

      <p id={`${id}-readout`} className={styles.srOnly} aria-live="polite">
        {point ? `${point.full}: ${metric.format(pointValue)} ${metric.label.toLowerCase()}` : ""}
      </p>

      <details className={styles.tableView}>
        <summary>Show as table</summary>
        <div className={styles.tableScroll}>
          <table>
            <thead>
              <tr>
                <th scope="col">{unitLabel === "hour" ? "Hour" : "Day"}</th>
                {METRICS.map((m) => (
                  <th key={m.id} scope="col">{m.label}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {points.map((p) => (
                <tr key={p.key}>
                  <th scope="row">{p.full}</th>
                  {METRICS.map((m) => (
                    <td key={m.id}>{m.format(p[m.id])}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
}
