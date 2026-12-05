// Number formats for reports. Safe on server and client.

const whole = new Intl.NumberFormat("en-US");
const compact = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 });

/** 1,284 under 10,000; 12.9K above. */
export function formatCount(n) {
  if (n == null) return "–";
  return n < 10_000 ? whole.format(Math.round(n)) : compact.format(n);
}

/** 0.4213 → "42%". */
export function formatPercent(ratio) {
  if (ratio == null) return "–";
  return `${Math.round(ratio * 100)}%`;
}

/** Seconds → "45s", "3m 12s", "1h 4m". */
export function formatDuration(seconds) {
  if (seconds == null) return "–";
  const s = Math.round(seconds);
  if (s < 60) return `${s}s`;
  if (s < 3600) return `${Math.floor(s / 60)}m ${s % 60}s`;
  return `${Math.floor(s / 3600)}h ${Math.floor((s % 3600) / 60)}m`;
}

export const METRICS = [
  { id: "visitors", label: "Visitors", format: formatCount, upIsGood: true },
  { id: "sessions", label: "Visits", format: formatCount, upIsGood: true },
  { id: "pageviews", label: "Page views", format: formatCount, upIsGood: true },
  { id: "bounceRate", label: "Bounce rate", format: formatPercent, upIsGood: false, rate: true },
  { id: "avgDuration", label: "Visit length", format: formatDuration, upIsGood: true },
];

/**
 * Change from the previous period: { text, direction: "up" | "down" | "flat", good: boolean | null }.
 * Rates change in percentage points; everything else in percent.
 */
export function describeChange(metric, current, previous) {
  if (current == null || previous == null) return null;
  if (metric.rate) {
    const points = Math.round((current - previous) * 100);
    if (points === 0) return { text: "No change", direction: "flat", good: null };
    return { text: `${points > 0 ? "+" : "−"}${Math.abs(points)} pts`, direction: points > 0 ? "up" : "down", good: points > 0 === metric.upIsGood };
  }
  if (previous === 0) return current > 0 ? { text: "New", direction: "up", good: metric.upIsGood } : null;
  const pct = Math.round(((current - previous) / previous) * 100);
  if (pct === 0) return { text: "No change", direction: "flat", good: null };
  return { text: `${pct > 0 ? "+" : "−"}${Math.abs(pct)}%`, direction: pct > 0 ? "up" : "down", good: pct > 0 === metric.upIsGood };
}
