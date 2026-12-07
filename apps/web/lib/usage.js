import "server-only";
import { prisma } from "@whoslooking/db";

// Monthly event usage per workspace (UTC months). The Worker counts events as
// it stores them and refuses events past the workspace's monthlyEventLimit.

export const WARN_AT = 0.8;

const monthStart = (now) => new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
const label = (date, options) => date.toLocaleDateString("en-GB", { ...options, timeZone: "UTC" });

/**
 * This month's usage for every workspace the user belongs to.
 * A limit of 0 means an operator paused the workspace (admin dashboard): level "paused".
 * @returns {Promise<{ id: string, name: string, events: number, limit: number, share: number, level: "ok" | "warn" | "reached" | "paused", month: string, resetsOn: string }[]>}
 */
export async function getUsageForUser(userId, now = new Date()) {
  const start = monthStart(now);
  const next = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + 1, 1));
  const workspaces = await prisma.workspace.findMany({
    where: { memberships: { some: { userId } } },
    select: { id: true, name: true, monthlyEventLimit: true, usage: { where: { month: start }, select: { events: true } } },
    orderBy: { createdAt: "asc" },
  });
  return workspaces.map((w) => {
    const events = w.usage[0]?.events ?? 0;
    const share = w.monthlyEventLimit ? events / w.monthlyEventLimit : 0;
    return {
      id: w.id,
      name: w.name,
      events,
      limit: w.monthlyEventLimit,
      share,
      level: w.monthlyEventLimit === 0 ? "paused" : share >= 1 ? "reached" : share >= WARN_AT ? "warn" : "ok",
      month: label(start, { month: "long" }),
      resetsOn: label(next, { day: "numeric", month: "long" }),
    };
  });
}
