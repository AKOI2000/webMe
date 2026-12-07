import "server-only";
import { prisma } from "@whoslooking/db";
import { rollupStatements, rollingRange } from "@whoslooking/db/rollup";

// How fresh the reports are. Totals, charts and breakdowns come from rollups
// that the ingestion Worker rebuilds every 10 minutes (cron "*/10 * * * *"),
// but only when events arrived since the last rebuild (so the database can
// sleep when nothing happens). "Right now" and the Debug page read raw events
// and don't wait for them.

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

/**
 * The last rebuild, and whether this website has events newer than it (they
 * show in reports after the next rebuild). No waiting events: reports are up to date.
 * @param {string} websiteId
 * @returns {Promise<{ rebuiltAt: string | null, waiting: boolean }>}
 */
export async function getFreshness(websiteId) {
  const rebuiltAt = await getRebuiltAt();
  if (!rebuiltAt) return { rebuiltAt, waiting: true };
  const [{ waiting }] = await prisma.$queryRawUnsafe(
    `SELECT EXISTS (SELECT 1 FROM event WHERE "websiteId" = $1 AND environment IN ('production', 'development') AND "receivedAt" > $2::timestamptz) AS waiting`,
    websiteId,
    rebuiltAt
  );
  return { rebuiltAt, waiting };
}

/** Rebuild the last 26 hours, exactly as the cron does. */
export async function rebuildNow() {
  const statements = rollupStatements(rollingRange());
  await prisma.$transaction(statements.map((s) => prisma.$executeRawUnsafe(s.text, ...s.params)));
  return getRebuiltAt();
}
