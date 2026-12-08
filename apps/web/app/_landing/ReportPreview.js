import styles from "../landing.module.scss";

// A still of the Reports page, drawn from example numbers (labelled on the page).
// Same marks as the dashboard: one series, an amber line over a faint amber wash.
const TILES = [
  ["Visitors", "1,204"],
  ["Visits", "1,530"],
  ["Page views", "4,210"],
  ["Bounce rate", "41.8%"],
];
const DAYS = [62, 70, 66, 81, 77, 69, 58, 74, 88, 85, 97, 91, 104, 112];
const PAGES = [
  ["/", 1320],
  ["/pricing", 683],
  ["/docs/install", 512],
  ["/blog/cookieless-analytics", 301],
];
const SOURCES = [
  ["Google", 412],
  ["Direct / None", 388],
  ["GitHub", 196],
  ["Hacker News", 141],
];

const W = 960;
const H = 200;
const PAD = { top: 12, bottom: 28 };

function chartPaths() {
  const max = Math.max(...DAYS) * 1.1;
  const x = (i) => (i / (DAYS.length - 1)) * W;
  const y = (v) => PAD.top + (1 - v / max) * (H - PAD.top - PAD.bottom);
  const line = DAYS.map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(" ");
  const base = H - PAD.bottom;
  return { line, area: `${line} L${W},${base} L0,${base} Z`, base, mid: y(max / 2) };
}

function List({ title, column, rows }) {
  const top = rows[0][1];
  return (
    <div>
      <p className={styles.listTitle}>
        <span>{title}</span>
        <span>{column}</span>
      </p>
      <ul className={styles.list}>
        {rows.map(([label, value]) => (
          <li key={label} className={styles.listRow}>
            <span className={styles.listBar} style={{ "--share": value / top }} data-bar-fill={value / top} aria-hidden="true" />
            <span>{label}</span>
            <span>{value.toLocaleString("en-GB")}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function ReportPreview() {
  const { line, area, base, mid } = chartPaths();
  return (
    <figure className={styles.report} data-report>
      <div className={styles.tiles}>
        {TILES.map(([label, value]) => (
          <div key={label} className={styles.tile}>
            <span className={styles.tileLabel}>{label}</span>
            <span className={styles.tileValue} data-count>
              {value}
            </span>
          </div>
        ))}
      </div>
      <div className={styles.chartWrap}>
        <svg className={styles.chart} viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Example chart: visitors per day over the last 14 days, rising from about 60 to 112.">
        <line className={styles.grid} x1="0" x2={W} y1={mid} y2={mid} />
        <line className={styles.grid} x1="0" x2={W} y1={base} y2={base} />
        <path className={styles.area} d={area} data-area />
        <path className={styles.line} d={line} data-line />
        <text className={styles.axis} x="0" y={H - 6}>
          14 days ago
        </text>
        <text className={styles.axis} x={W} y={H - 6} textAnchor="end">
          Today
        </text>
      </svg>
      </div>
      <div className={styles.lists}>
        <List title="Top pages" column="Views" rows={PAGES} />
        <List title="Sources" column="Visitors" rows={SOURCES} />
      </div>
      <figcaption className={styles.reportFoot}>
        <span>Example data, last 14 days.</span>
        <span>Also on the page: countries, devices, browsers, campaigns and custom events.</span>
      </figcaption>
    </figure>
  );
}
