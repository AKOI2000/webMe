// Report date ranges, in the website's timezone (docs/how-we-count.md).
// Stats are stored per UTC hour, so a range is a pair of UTC hour instants.
// For half- and quarter-hour timezones the day's edges round to the nearest hour.

const HOUR = 60 * 60 * 1000;
const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;
export const MAX_RANGE_DAYS = 366;

export const PRESETS = [
  { id: "today", label: "Today" },
  { id: "yesterday", label: "Yesterday" },
  { id: "7d", label: "7 days" },
  { id: "30d", label: "30 days" },
];
export const DEFAULT_PRESET = "7d";

/** "YYYY-MM-DD" for an instant, in a timezone. */
export function localDay(ms, timeZone) {
  return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(ms);
}

/** "YYYY-MM-DD HH" (24h) for an instant, in a timezone. Matches to_char(..., 'YYYY-MM-DD HH24'). */
export function localHour(ms, timeZone) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", hourCycle: "h23" })
      .formatToParts(ms)
      .map((p) => [p.type, p.value])
  );
  return `${parts.year}-${parts.month}-${parts.day} ${parts.hour}`;
}

/** Add days to a "YYYY-MM-DD" string. */
export function addDays(day, n) {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

function daysBetween(a, b) {
  return Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / (24 * HOUR));
}

/** Offset of a timezone from UTC at an instant, in ms (wall clock − UTC). */
function offsetAt(ms, timeZone) {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", { timeZone, hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric", second: "numeric" })
      .formatToParts(ms)
      .map((x) => [x.type, Number(x.value)])
  );
  return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - Math.floor(ms / 1000) * 1000;
}

/** The UTC instant of local midnight starting `day`, rounded to the nearest hour. */
export function midnightUtc(day, timeZone) {
  const guess = Date.parse(`${day}T00:00:00Z`);
  let ms = guess - offsetAt(guess, timeZone);
  ms = guess - offsetAt(ms, timeZone); // second pass settles DST changes
  return Math.round(ms / HOUR) * HOUR;
}

/**
 * Read the range from the URL. Bad or missing values fall back to the default.
 * @param {{ range?: string, from?: string, to?: string }} query
 * @param {string} timeZone
 */
export function resolveRange(query, timeZone, now = Date.now()) {
  const today = localDay(now, timeZone);
  let preset = PRESETS.some((p) => p.id === query.range) ? query.range : DEFAULT_PRESET;
  let first;
  let last; // inclusive local days

  const custom = DAY_RE.test(query.from ?? "") && DAY_RE.test(query.to ?? "");
  if (custom && query.from <= query.to && daysBetween(query.from, query.to) < MAX_RANGE_DAYS) {
    preset = "custom";
    first = query.from;
    last = query.to > today ? today : query.to;
    if (first > last) first = last;
  } else if (preset === "today") {
    first = last = today;
  } else if (preset === "yesterday") {
    first = last = addDays(today, -1);
  } else {
    last = today;
    first = addDays(today, preset === "30d" ? -29 : -6);
  }

  const days = daysBetween(first, last) + 1;
  const from = midnightUtc(first, timeZone);
  const to = midnightUtc(addDays(last, 1), timeZone);
  // The period before, covering the same elapsed time: today so far is
  // compared with the same hours yesterday, not all of yesterday.
  const elapsed = Math.min(to, Math.ceil(now / HOUR) * HOUR) - from;
  const previousFrom = midnightUtc(addDays(first, -days), timeZone);

  return {
    /** The moment the range was resolved, and that day in the website's timezone. */
    now,
    today,
    preset,
    first,
    last,
    days,
    from: new Date(from),
    to: new Date(to),
    previous: { from: new Date(previousFrom), to: new Date(Math.min(from, previousFrom + elapsed)) },
    /** Hourly buckets for one or two days, daily otherwise. */
    unit: days <= 2 ? "hour" : "day",
    /** Bucket keys in order, matching the SQL keys. */
    buckets() {
      if (this.unit === "day") return Array.from({ length: days }, (_, i) => addDays(first, i));
      const keys = [];
      for (let ms = from; ms < Math.min(to, Math.floor(now / HOUR) * HOUR + HOUR); ms += HOUR) keys.push(localHour(ms, timeZone));
      return [...new Set(keys)];
    },
  };
}

/** "Last 7 days", "Today", "1–5 Dec 2026"… for headings and the comparison note. */
export function describeRange(range) {
  if (range.preset === "today") return "today";
  if (range.preset === "yesterday") return "yesterday";
  if (range.preset !== "custom") return `the last ${range.days} days`;
  const fmt = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
  return range.first === range.last ? fmt.format(Date.parse(range.first)) : fmt.formatRange(Date.parse(range.first), Date.parse(range.last));
}
