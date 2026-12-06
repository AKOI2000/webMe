// Writes apps/ingest/.dev.vars (gitignored) from the root .env, so `wrangler dev`
// uses the same database (and email settings) as the dashboard.
import { readFileSync, writeFileSync } from "node:fs";
import { parse } from "dotenv";

const root = parse(readFileSync(new URL("../../../.env", import.meta.url)));
if (!root.DATABASE_URL) {
  console.error("DATABASE_URL is missing from the root .env");
  process.exit(1);
}
const vars = {
  DATABASE_URL: root.DATABASE_URL,
  // Usage emails (src/usage-email.js). Optional: without a key they're skipped.
  RESEND_API_KEY: root.RESEND_API_KEY,
  EMAIL_FROM: root.EMAIL_FROM,
  // Where the emails' "Open your dashboard" button points.
  APP_URL: root.BETTER_AUTH_URL,
};
const lines = Object.entries(vars)
  .filter(([, value]) => value)
  .map(([name, value]) => `${name}=${JSON.stringify(value)}`);
writeFileSync(new URL("../.dev.vars", import.meta.url), `${lines.join("\n")}\n`);
console.log("wrote apps/ingest/.dev.vars");
