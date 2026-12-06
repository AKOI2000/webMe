import { apiRoute, describe, parseQuery } from "@/lib/api";
import { countEvent, getEventProperties } from "@/lib/debug";

// GET /api/v1/events/<name>/properties?range=7d
// For one custom event: each property's top 10 values. Events sent without a
// property count as "(not set)" for it; `others` is how many values didn't fit.

export const GET = apiRoute(async ({ website, params, query }) => {
  const { values, range } = parseQuery(query, website);
  const total = await countEvent(website.id, values.env, range, params.name);
  const properties = total ? await getEventProperties(website.id, values.env, range, params.name, total) : [];
  return {
    ...describe(website, values.env, range),
    event: params.name,
    count: total,
    properties: properties.map((p) => ({
      key: p.key,
      count: p.set,
      values: p.rows.map((r) => ({ value: r.label, count: r.value })),
      others: p.others,
    })),
  };
});
