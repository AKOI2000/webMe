import "server-only";
import { prisma } from "@whoslooking/db";
import { rollupStatements, rollingRange } from "@whoslooking/db/rollup";

// How fresh the reports are. Totals, charts and breakdowns come from rollups
// that the ingestion Worker rebuilds every 10 minutes (cron "*/10 * * * *");
// "Right now" and the Debug page read raw events and don't wait for them.

export const REBUILD_EVERY_MINUTES = 10;

/**
 * Locally the Worker's cron never runs, so the dashboard offers a "Rebuild now"
 * button instead: always under `next dev`, and under `next start` when
 * ALLOW_MANUAL_REBUILD=true. Never in a deployed dashboard, where the cron does it.
 */
export function manualRebuildAllowed() {
  return process.env.NODE_ENV !== "production" || process.env.ALLOW_MANUAL_REBUILD === "true";
}

/** When the reports were last rebuilt (ISO string), or null if never. */
export async function getRebuiltAt() {
  const row = await prisma.rollupState.findUnique({ where: { id: "stats" } });
  return row ? row.rebuiltAt.toISOString() : null;
}

/** Rebuild the last 26 hours, exactly as the cron does. */
export async function rebuildNow() {
  const statements = rollupStatements(rollingRange());
  await prisma.$transaction(statements.map((s) => prisma.$executeRawUnsafe(s.text, ...s.params)));
  return getRebuiltAt();
}
