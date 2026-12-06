import { apiRoute, describe, parseQuery, PARAMS } from "@/lib/api";
import { getLive } from "@/lib/reports";

// GET /api/v1/realtime?env=production&limit=5
// Live, from raw events: visitors in the last 5 minutes, and the pages viewed
// in the last 30 minutes.

export const GET = apiRoute(async ({ website, query }) => {
  const { values } = parseQuery(query, website, { ...PARAMS.envOnly, ...PARAMS.limit }, { dates: false });
  const live = await getLive(website.id, values.env, { pages: values.limit });
  return {
    ...describe(website, values.env),
    visitors: live.visitors,
    pages: live.pages.map((p) => ({ path: p.label, pageviews: p.value })),
  };
});
