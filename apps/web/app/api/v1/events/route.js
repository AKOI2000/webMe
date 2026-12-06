import { apiRoute, describe, parseQuery } from "@/lib/api";
import { getCustomEvents } from "@/lib/debug";

// GET /api/v1/events?range=7d
// Custom events in the range (up to 50), from raw events: count and unique visitors.

export const GET = apiRoute(async ({ website, query }) => {
  const { values, range } = parseQuery(query, website);
  const events = await getCustomEvents(website.id, values.env, range);
  return {
    ...describe(website, values.env, range),
    results: events.map((e) => ({ name: e.label, count: e.value, visitors: e.visitors })),
  };
});
