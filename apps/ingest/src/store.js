// Batched insert of enriched events into the `event` table.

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
 * @param {(text: string, params: unknown[]) => Promise<any[]>} query
 * @param {Record<string, unknown>[]} rows  enriched events (see index.js toRow)
 * @returns {Promise<number>} rows inserted
 */
export async function insertEvents(query, rows) {
  let inserted = 0;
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
    await query(`INSERT INTO event (${columnList}) VALUES ${tuples.join(", ")}`, params);
    inserted += chunk.length;
  }
  return inserted;
}
