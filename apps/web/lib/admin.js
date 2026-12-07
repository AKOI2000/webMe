import "server-only";
import { notFound } from "next/navigation";
import { prisma } from "@whoslooking/db";
import { requireSession } from "./session";
import { isAdmin } from "./admin-access";

export { isAdmin };

// Operator (admin) dashboard: platform-wide numbers for whoever runs the
// hosted service. Access: ADMIN_EMAILS (comma-separated, server env only) and
// a confirmed email. Everyone else gets a 404, so the pages' existence isn't
// revealed. Spec: product-md/website-analytics-platform.md, "Operator dashboard".

/** Free-tier budgets the overview measures against (see product-md/COSTS.md). */
export const FREE_TIER = {
  /** Cloudflare Queues free: 10,000 operations a day, 3 per request. */
  requestsPerDay: 3300,
  /** About 30 days of that. */
  eventsPerMonth: 100_000,
  /** Neon free storage per project. */
  storageBytes: 1024 ** 3,
};
export const MAX_LIMIT = 10_000_000;

const q = (text, ...params) => prisma.$queryRawUnsafe(text, ...params.map((p) => (p instanceof Date ? p.toISOString() : p)));
const THIS_MONTH = `date_trunc('month', now() AT TIME ZONE 'UTC')::date`;
const TODAY_UTC = `(date_trunc('day', now() AT TIME ZONE 'UTC') AT TIME ZONE 'UTC')`;

/** The signed-in admin, or a 404 for anyone else. */
export async function requireAdmin() {
  const session = await requireSession();
  if (!isAdmin(session.user)) notFound();
  return session.user;
}

// ───────── Reads ─────────

export async function getAdminOverview() {
  const [totals] = await q(`
    SELECT
      (SELECT count(*) FROM "user")::int AS users,
      (SELECT count(*) FROM "user" WHERE "createdAt" > now() - interval '7 days')::int AS "newUsers",
      (SELECT count(*) FROM "user" WHERE "emailVerified")::int AS "confirmedUsers",
      (SELECT count(*) FROM workspace)::int AS workspaces,
      (SELECT count(*) FROM website)::int AS websites,
      (SELECT count(DISTINCT "websiteId") FROM event WHERE "receivedAt" > now() - interval '7 days')::int AS "activeWebsites",
      (SELECT coalesce(sum(events), 0) FROM usage_monthly WHERE month = ${THIS_MONTH})::int AS "monthEvents",
      (SELECT count(*) FROM event WHERE "receivedAt" >= ${TODAY_UTC})::int AS "todayEvents",
      pg_database_size(current_database())::float8 AS "dbBytes"`);
  const rejected = await q(`
    SELECT reason::text AS reason, sum(count)::int AS count
    FROM ingest_rejection WHERE "lastAt" > now() - interval '24 hours'
    GROUP BY reason ORDER BY count DESC`);
  return { ...totals, rejected };
}

/** @param {string} [search] name or email */
export async function listAdminUsers(search = "") {
  const term = search.trim();
  return q(
    `SELECT u.id, u.name, u.email, u."emailVerified", u."createdAt",
       coalesce((SELECT array_agg(DISTINCT a."providerId" ORDER BY a."providerId") FROM account a WHERE a."userId" = u.id), '{}') AS methods,
       (SELECT count(*) FROM membership m WHERE m."userId" = u.id)::int AS workspaces,
       (SELECT coalesce(sum(um.events), 0) FROM membership m
          JOIN usage_monthly um ON um."workspaceId" = m."workspaceId" AND um.month = ${THIS_MONTH}
          WHERE m."userId" = u.id AND m.role = 'owner')::int AS "monthEvents",
       (SELECT max(s."updatedAt") FROM session s WHERE s."userId" = u.id) AS "lastSeen"
     FROM "user" u
     WHERE $1 = '' OR u.name ILIKE $2 OR u.email ILIKE $2
     ORDER BY u."createdAt" DESC
     LIMIT 200`,
    term,
    `%${term.replace(/[\\%_]/g, (c) => `\\${c}`)}%`
  );
}

export async function listAdminWorkspaces() {
  return q(`
    SELECT w.id, w.name, w."monthlyEventLimit" AS "limit", w."createdAt",
      o.name AS "ownerName", o.email AS "ownerEmail",
      (SELECT count(*) FROM membership m WHERE m."workspaceId" = w.id)::int AS members,
      (SELECT count(*) FROM website s WHERE s."workspaceId" = w.id)::int AS websites,
      coalesce(um.events, 0)::int AS events
    FROM workspace w
    LEFT JOIN usage_monthly um ON um."workspaceId" = w.id AND um.month = ${THIS_MONTH}
    LEFT JOIN LATERAL (
      SELECT u.name, u.email FROM membership m JOIN "user" u ON u.id = m."userId"
      WHERE m."workspaceId" = w.id AND m.role = 'owner' LIMIT 1
    ) o ON true
    ORDER BY events DESC, w."createdAt" DESC
    LIMIT 500`);
}

export async function listAdminWebsites() {
  return q(`
    SELECT s.id, s.name, s.domain, s."createdAt", w.name AS workspace,
      (SELECT max(e."receivedAt") FROM event e WHERE e."websiteId" = s.id) AS "lastEvent",
      (SELECT count(*) FROM event e WHERE e."websiteId" = s.id AND e."receivedAt" > now() - interval '30 days')::int AS "events30d",
      (SELECT coalesce(sum(r.count), 0) FROM ingest_rejection r WHERE r."websiteId" = s.id AND r."lastAt" > now() - interval '24 hours')::int AS "rejected24h"
    FROM website s
    JOIN workspace w ON w.id = s."workspaceId"
    ORDER BY "lastEvent" DESC NULLS LAST, s."createdAt" DESC
    LIMIT 500`);
}

export async function listAuditLog() {
  return prisma.adminAuditLog.findMany({ orderBy: { createdAt: "desc" }, take: 100 });
}

// ───────── Changes ─────────

export class AdminError extends Error {}

/**
 * Change a workspace's monthly event limit (0 pauses ingestion). Recorded in
 * the audit log. The Worker picks it up within a minute (its cache).
 * @param {{ id: string, email: string }} actor
 * @param {string} workspaceId
 * @param {number} limit
 */
export async function setWorkspaceLimit(actor, workspaceId, limit) {
  if (!Number.isInteger(limit) || limit < 0 || limit > MAX_LIMIT) {
    throw new AdminError(`Enter a whole number from 0 to ${MAX_LIMIT.toLocaleString("en-US")}.`);
  }
  return prisma.$transaction(async (tx) => {
    const workspace = await tx.workspace.findUnique({ where: { id: workspaceId }, select: { name: true, monthlyEventLimit: true } });
    if (!workspace) throw new AdminError("That workspace no longer exists.");
    if (workspace.monthlyEventLimit === limit) return workspace;
    await tx.workspace.update({ where: { id: workspaceId }, data: { monthlyEventLimit: limit } });
    await tx.adminAuditLog.create({
      data: {
        actorId: actor.id,
        actorEmail: actor.email,
        action: "workspace.limit",
        targetType: "workspace",
        targetId: workspaceId,
        targetName: workspace.name,
        before: { monthlyEventLimit: workspace.monthlyEventLimit },
        after: { monthlyEventLimit: limit },
      },
    });
    return { name: workspace.name, monthlyEventLimit: limit };
  });
}
