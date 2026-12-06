import "server-only";
import { randomBytes } from "node:crypto";
import { prisma } from "@whoslooking/db";
import { WEBSITE_LIMITS, siteKeyPrefix } from "@whoslooking/schema";

/** A new public site key: prefix + 24 URL-safe random chars (144 bits). */
export function generateSiteKey(kind) {
  return siteKeyPrefix(kind) + randomBytes(18).toString("base64url");
}

/** Workspaces the user belongs to, oldest first, with their website counts. */
export function listWorkspaces(userId) {
  return prisma.workspace.findMany({
    where: { memberships: { some: { userId } } },
    include: { _count: { select: { websites: true } } },
    orderBy: { createdAt: "asc" },
  });
}

/** Websites across the user's workspaces, newest first. */
export function listWebsites(userId) {
  return prisma.website.findMany({
    where: { workspace: { memberships: { some: { userId } } } },
    select: { id: true, name: true, domain: true, timezone: true, createdAt: true },
    orderBy: { createdAt: "desc" },
  });
}

/**
 * One website with its environments and active keys, only if the user is a
 * member of its workspace. Returns null otherwise (callers show a 404, so a
 * stranger can't tell whether the id exists).
 */
export function getWebsiteForUser(userId, websiteId) {
  return prisma.website.findFirst({
    where: { id: websiteId, workspace: { memberships: { some: { userId } } } },
    include: {
      environments: {
        orderBy: { kind: "asc" }, // production, then development
        include: {
          siteKeys: {
            where: { revokedAt: null },
            orderBy: { createdAt: "asc" },
            select: { id: true, key: true, createdAt: true },
          },
        },
      },
    },
  });
}

export class WebsiteError extends Error {
  /** @param {string} message @param {string} [field] */
  constructor(message, field = "form") {
    super(message);
    this.field = field;
  }
}

/**
 * Create a website with its production and development environments and one
 * site key for each, in a single transaction.
 *
 * @param {string} userId
 * @param {string} workspaceId
 * @param {{ name: string, domain: string, timezone: string }} data  already validated
 */
export async function createWebsite(userId, workspaceId, data) {
  try {
    return await prisma.$transaction(async (tx) => {
      // A confirmed email keeps throwaway accounts from creating sites to send events to.
      const user = await tx.user.findUnique({ where: { id: userId }, select: { emailVerified: true } });
      if (!user?.emailVerified) {
        throw new WebsiteError("Confirm your email before adding a website: use the link we emailed you, or resend it from the banner above.");
      }

      const membership = await tx.membership.findUnique({
        where: { userId_workspaceId: { userId, workspaceId } },
        select: { id: true },
      });
      if (!membership) throw new WebsiteError("You don't have access to that workspace.");

      const count = await tx.website.count({ where: { workspaceId } });
      if (count >= WEBSITE_LIMITS.maxWebsitesPerWorkspace) {
        throw new WebsiteError(
          `This workspace already has ${WEBSITE_LIMITS.maxWebsitesPerWorkspace} websites, the most the free plan allows. Remove one to add another.`
        );
      }

      return tx.website.create({
        data: {
          workspaceId,
          name: data.name,
          domain: data.domain,
          timezone: data.timezone,
          environments: {
            create: ["production", "development"].map((kind) => ({
              kind,
              siteKeys: { create: { key: generateSiteKey(kind) } },
            })),
          },
        },
        select: { id: true },
      });
    });
  } catch (error) {
    // Unique (workspaceId, domain): the same domain is already in this workspace.
    if (error?.code === "P2002") {
      throw new WebsiteError(`${data.domain} is already in this workspace.`, "domain");
    }
    throw error;
  }
}

/** The user's role in the website's workspace ("owner" | "member"), or null. */
export async function getWebsiteRole(userId, websiteId) {
  const membership = await prisma.membership.findFirst({
    where: { userId, workspace: { websites: { some: { id: websiteId } } } },
    select: { role: true },
  });
  return membership?.role ?? null;
}

/**
 * Save website settings. Any member of the workspace may edit.
 *
 * @param {string} userId
 * @param {string} websiteId
 * @param {{ name: string, domain: string, timezone: string, allowedHostnames: string[],
 *           keepQueryParams: string[], identifiedMode: boolean }} data  already validated
 */
export async function updateWebsite(userId, websiteId, data) {
  try {
    const { count } = await prisma.website.updateMany({
      where: { id: websiteId, workspace: { memberships: { some: { userId } } } },
      data: {
        name: data.name,
        domain: data.domain,
        timezone: data.timezone,
        allowedHostnames: data.allowedHostnames,
        keepQueryParams: data.keepQueryParams,
        identifiedMode: data.identifiedMode,
      },
    });
    if (count === 0) throw new WebsiteError("That website doesn't exist or you don't have access to it.");
  } catch (error) {
    if (error?.code === "P2002") {
      throw new WebsiteError(`${data.domain} is already in this workspace.`, "domain");
    }
    throw error;
  }
}

/**
 * Delete a website with its environments, keys and events (cascade).
 * Only workspace owners may delete, and only after typing the domain.
 */
export async function deleteWebsite(userId, websiteId, confirmation) {
  const website = await prisma.website.findFirst({
    where: { id: websiteId, workspace: { memberships: { some: { userId } } } },
    select: { domain: true, workspace: { select: { memberships: { where: { userId }, select: { role: true } } } } },
  });
  if (!website) throw new WebsiteError("That website doesn't exist or you don't have access to it.");
  if (website.workspace.memberships[0]?.role !== "owner") {
    throw new WebsiteError("Only the workspace owner can delete a website.", "confirm");
  }
  if (String(confirmation ?? "").trim().toLowerCase() !== website.domain) {
    throw new WebsiteError(`Type ${website.domain} to confirm.`, "confirm");
  }
  await prisma.website.delete({ where: { id: websiteId } });
}

/** Whether the user can see a website (member of its workspace). */
export async function canViewWebsite(userId, websiteId) {
  const website = await prisma.website.findFirst({
    where: { id: websiteId, workspace: { memberships: { some: { userId } } } },
    select: { id: true },
  });
  return Boolean(website);
}

/** What "Delete collected data" can clear. */
export const DATA_SCOPES = {
  development: ["development"],
  production: ["production"],
  all: ["production", "development"],
};

/**
 * Delete a website's collected data for one or both environments: raw events,
 * visits, hourly stats and turned-away counts. The website, its keys and its
 * settings stay. Owner only, after typing the domain. Monthly usage isn't
 * refunded: it counts events received.
 * @returns {Promise<{ events: number }>}
 */
export async function clearWebsiteData(userId, websiteId, scope, confirmation) {
  const environments = DATA_SCOPES[scope];
  if (!environments) throw new WebsiteError("Choose which data to delete.", "scope");
  const website = await prisma.website.findFirst({
    where: { id: websiteId, workspace: { memberships: { some: { userId } } } },
    select: { domain: true, workspace: { select: { memberships: { where: { userId }, select: { role: true } } } } },
  });
  if (!website) throw new WebsiteError("That website doesn't exist or you don't have access to it.");
  if (website.workspace.memberships[0]?.role !== "owner") {
    throw new WebsiteError("Only the workspace owner can delete collected data.", "confirm");
  }
  if (String(confirmation ?? "").trim().toLowerCase() !== website.domain) {
    throw new WebsiteError(`Type ${website.domain} to confirm.`, "confirm");
  }
  const where = { websiteId, environment: { in: environments } };
  const [events] = await prisma.$transaction([
    prisma.event.deleteMany({ where }),
    prisma.visitSession.deleteMany({ where }),
    prisma.statsHourly.deleteMany({ where }),
    prisma.ingestRejection.deleteMany({ where }),
  ]);
  return { events: events.count };
}
