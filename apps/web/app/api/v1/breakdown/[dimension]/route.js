import { ApiError, apiRoute, describe, parseQuery, PARAMS } from "@/lib/api";
import { BREAKDOWNS } from "@/lib/reports";
import { getRebuiltAt } from "@/lib/freshness";

// GET /api/v1/breakdown/<dimension>?range=7d&limit=10
// Top values of one dimension. Ranked by page views (pages), visits (entry and
// exit pages), event count (events) or unique visitors (everything else).
// value null means unknown (country, browser…) or none.

export const GET = apiRoute(async ({ website, params, query }) => {
  const breakdown = Object.hasOwn(BREAKDOWNS, params.dimension) ? BREAKDOWNS[params.dimension] : null;
  if (!breakdown) {
    throw new ApiError(404, "unknown_dimension", `There's no "${params.dimension}" breakdown. Use one of: ${Object.keys(BREAKDOWNS).join(", ")}.`);
  }
  const { values, range } = parseQuery(query, website, PARAMS.limit);
  const [rows, updatedAt] = await Promise.all([breakdown.get(website.id, values.env, range, values.limit), getRebuiltAt()]);
  return {
    ...describe(website, values.env, range),
    dimension: params.dimension,
    metric: breakdown.metric,
    results: rows.map((r) => ({ value: r.label === "" ? null : r.label, [breakdown.metric]: r.value })),
    updatedAt,
  };
});
