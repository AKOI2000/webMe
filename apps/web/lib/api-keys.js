import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { prisma } from "@whoslooking/db";

// Secret keys for the stats API. A key reads one website's reports and
// nothing else. Only its SHA-256 hash is stored: the key is shown once, when
// it's created. 192 random bits, so a fast hash is enough (nothing to brute-force).

export const API_KEY_PREFIX = "sk_";
export const MAX_KEYS_PER_WEBSITE = 10;
const START_LENGTH = API_KEY_PREFIX.length + 6;

export class ApiKeyError extends Error {
  constructor(message, field = "form") {
    super(message);
    this.field = field;
  }
}

export const hashKey = (key) => createHash("sha256").update(key).digest("hex");

/** Active keys for a website, newest first, if the user is a member. */
export function listApiKeys(userId, websiteId) {
  return prisma.apiKey.findMany({
    where: { websiteId, revokedAt: null, website: { workspace: { memberships: { some: { userId } } } } },
    select: { id: true, name: true, start: true, createdAt: true, lastUsedAt: true },
    orderBy: { createdAt: "desc" },
  });
}

/**
 * Create a key. Returns the full key: the only time it exists outside the
 * caller's hands. Any member of the website's workspace may create one.
 * @param {string} userId @param {string} websiteId @param {string} name
 */
export async function createApiKey(userId, websiteId, name) {
  const clean = String(name ?? "").trim().replace(/\s+/g, " ");
  if (!clean) throw new ApiKeyError("Give the key a name, so you know where it's used.", "name");
  if (clean.length > 60) throw new ApiKeyError("Keep the name under 60 characters.", "name");

  return prisma.$transaction(async (tx) => {
    const website = await tx.website.findFirst({
      where: { id: websiteId, workspace: { memberships: { some: { userId } } } },
      select: { id: true },
    });
    if (!website) throw new ApiKeyError("That website doesn't exist or you don't have access to it.");
    const count = await tx.apiKey.count({ where: { websiteId, revokedAt: null } });
    if (count >= MAX_KEYS_PER_WEBSITE) {
      throw new ApiKeyError(`A website can have ${MAX_KEYS_PER_WEBSITE} active keys. Revoke one you no longer use.`);
    }
    const key = API_KEY_PREFIX + randomBytes(24).toString("base64url");
    await tx.apiKey.create({ data: { websiteId, name: clean, start: key.slice(0, START_LENGTH), hash: hashKey(key) } });
    return key;
  });
}

/** Revoke a key: it stops working at once. Any member may revoke. */
export async function revokeApiKey(userId, websiteId, keyId) {
  const { count } = await prisma.apiKey.updateMany({
    where: { id: keyId, websiteId, revokedAt: null, website: { workspace: { memberships: { some: { userId } } } } },
    data: { revokedAt: new Date() },
  });
  if (count === 0) throw new ApiKeyError("That key doesn't exist or was already revoked.");
}
