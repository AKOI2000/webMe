import { apiRoute, apiMetrics, describe, parseQuery } from "@/lib/api";
import { getOverview } from "@/lib/reports";
import { getRebuiltAt } from "@/lib/freshness";

// GET /api/v1/stats?range=7d&env=production
// Headline numbers for the range, and for the period before it (same length;
// a range that runs to now is compared with the same elapsed time).

export const GET = apiRoute(async ({ website, query }) => {
  const { values, range } = parseQuery(query, website);
  const [overview, updatedAt] = await Promise.all([getOverview(website.id, values.env, range), getRebuiltAt()]);
  return {
    ...describe(website, values.env, range),
    results: apiMetrics(overview.current),
    previous: { from: range.previous.from.toISOString(), to: range.previous.to.toISOString(), results: apiMetrics(overview.previous) },
    updatedAt,
  };
});
