// Writes apps/ingest/.dev.vars (gitignored) with DATABASE_URL from the root .env,
// so `wrangler dev` uses the same database as the dashboard.
import { readFileSync, writeFileSync } from "node:fs";
import { parse } from "dotenv";

const root = parse(readFileSync(new URL("../../../.env", import.meta.url)));
if (!root.DATABASE_URL) {
  console.error("DATABASE_URL is missing from the root .env");
  process.exit(1);
}
writeFileSync(new URL("../.dev.vars", import.meta.url), `DATABASE_URL=${JSON.stringify(root.DATABASE_URL)}\n`);
console.log("wrote apps/ingest/.dev.vars");
