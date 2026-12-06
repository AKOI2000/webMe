import { apiRoute, apiMetrics, describe, parseQuery, PARAMS } from "@/lib/api";
import { getSeries } from "@/lib/reports";
import { getRebuiltAt } from "@/lib/freshness";

// GET /api/v1/timeseries?range=30d&interval=day
// One row per hour or day, in the website's timezone, zeros included.
// interval defaults to hour for one or two days, day otherwise.

export const GET = apiRoute(async ({ website, query }) => {
  const { values, range } = parseQuery(query, website, PARAMS.interval);
  if (values.interval) range.unit = values.interval;
  const [points, updatedAt] = await Promise.all([getSeries(website.id, values.env, range, website.timezone), getRebuiltAt()]);
  const runsToNow = range.to.getTime() > range.now;
  return {
    ...describe(website, values.env, range),
    interval: range.unit,
    results: points.map((p, i) => ({
      // "2026-12-06" or "2026-12-06T14:00", local to the website.
      date: range.unit === "hour" ? `${p.key.replace(" ", "T")}:00` : p.key,
      ...apiMetrics(p),
      // The current hour or day, still filling up.
      partial: runsToNow && i === points.length - 1,
    })),
    updatedAt,
  };
});
