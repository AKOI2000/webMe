// Batched insert of enriched events into the `event` table, and the monthly
// usage count that goes with it (same transaction: a retried batch is either
// fully stored and counted, or neither).

const COLUMNS = [
  ["websiteId", ""],
  ["environment", '::"EnvironmentKind"'],
  ["receivedAt", "::timestamptz"],
  ["clientAt", "::timestamptz"],
  ["type", '::"EventType"'],
  ["name", ""],
  ["hostname", ""],
  ["path", ""],
  ["query", ""],
  ["title", ""],
  ["referrerHost", ""],
  ["utmSource", ""],
  ["utmMedium", ""],
  ["utmCampaign", ""],
  ["utmContent", ""],
  ["utmTerm", ""],
  ["ref", ""],
  ["visitorId", ""],
  ["country", ""],
  ["browser", ""],
  ["browserVersion", ""],
  ["os", ""],
  ["osVersion", ""],
  ["deviceType", '::"DeviceType"'],
  ["screenWidth", "::int"],
  ["props", "::jsonb"],
  ["debug", "::boolean"],
];

// Postgres allows 65,535 parameters per statement: 27 columns × 1,000 rows is well under.
const ROWS_PER_STATEMENT = 1000;

/**
 * The INSERT statements for these rows, 1,000 rows each.
 * @param {Record<string, unknown>[]} rows  enriched events (see index.js toRow)
 * @returns {{ text: string, params: unknown[] }[]}
 */
export function insertStatements(rows) {
  const statements = [];
  for (let start = 0; start < rows.length; start += ROWS_PER_STATEMENT) {
    const chunk = rows.slice(start, start + ROWS_PER_STATEMENT);
    const params = [];
    const tuples = chunk.map((row) => {
      const placeholders = COLUMNS.map(([column, cast]) => {
        const value = row[column];
        params.push(column === "props" && value != null ? JSON.stringify(value) : value ?? null);
        return `$${params.length}${cast}`;
      });
      return `(${placeholders.join(", ")})`;
    });
    const columnList = COLUMNS.map(([column]) => `"${column}"`).join(", ");
    statements.push({ text: `INSERT INTO event (${columnList}) VALUES ${tuples.join(", ")}`, params });
  }
  return statements;
}

/**
 * Add these rows to their workspaces' monthly usage (UTC month of receivedAt).
 * @param {Record<string, unknown>[]} rows
 */
export function usageStatement(rows) {
  const counts = new Map();
  for (const row of rows) {
    const key = `${row.websiteId}|${String(row.receivedAt).slice(0, 7)}-01`;
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  const entries = [...counts].map(([key, n]) => [...key.split("|"), n]);
  return {
    text: `INSERT INTO usage_monthly ("workspaceId", month, events)
           SELECT w."workspaceId", c.month, sum(c.n)::int
           FROM unnest($1::text[], $2::date[], $3::int[]) AS c (website_id, month, n)
           JOIN website w ON w.id = c.website_id
           GROUP BY 1, 2
           ON CONFLICT ("workspaceId", month) DO UPDATE
             SET events = usage_monthly.events + excluded.events, "updatedAt" = now()`,
    params: [entries.map((e) => e[0]), entries.map((e) => e[1]), entries.map((e) => e[2])],
  };
}

/**
 * Insert and count, one statement at a time (for tests and simple callers).
 * The queue consumer runs the same statements in one transaction.
 * @param {(text: string, params: unknown[]) => Promise<any[]>} query
 */
export async function insertEvents(query, rows) {
  for (const { text, params } of [...insertStatements(rows), usageStatement(rows)]) await query(text, params);
  return rows.length;
}
