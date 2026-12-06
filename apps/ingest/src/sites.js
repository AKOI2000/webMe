// Site key lookup, cached per Worker isolate, and the hostname check.

const TTL_MS = 60_000; // settings changes reach ingestion within a minute
const MISS_TTL_MS = 30_000; // remember unknown keys briefly, so junk can't hammer the DB
const MAX_ENTRIES = 5_000;

/** @type {Map<string, { site: Site|null, expires: number }>} */
const cache = new Map();

/**
 * @typedef {{ key: string, revoked: boolean, environment: "production"|"development",
 *   websiteId: string, domain: string, allowedHostnames: string[],
 *   keepQueryParams: string[], identifiedMode: boolean, workspaceId: string, monthlyEventLimit: number }} Site
 */

/**
 * @param {(text: string, params: unknown[]) => Promise<any[]>} query
 * @param {string} key
 * @returns {Promise<Site|null>}
 */
export async function lookupSite(query, key, now = Date.now()) {
  const hit = cache.get(key);
  if (hit && hit.expires > now) return hit.site;

  const rows = await query(
    `SELECT k."revokedAt" IS NOT NULL AS revoked, e.kind AS environment,
            w.id AS "websiteId", w.domain, w."allowedHostnames", w."keepQueryParams", w."identifiedMode",
            w."workspaceId", ws."monthlyEventLimit"
       FROM site_key k
       JOIN environment e ON e.id = k."environmentId"
       JOIN website w ON w.id = e."websiteId"
       JOIN workspace ws ON ws.id = w."workspaceId"
      WHERE k.key = $1`,
    [key]
  );
  const site = rows[0] ? { key, ...rows[0] } : null;

  if (cache.size >= MAX_ENTRIES) cache.delete(cache.keys().next().value);
  cache.set(key, { site, expires: now + (site ? TTL_MS : MISS_TTL_MS) });
  return site;
}

/** For tests. */
export function clearSiteCache() {
  cache.clear();
}

/**
 * May this hostname send events with this key? Development keys accept any
 * host (localhost, preview builds); their data is kept apart from reports.
 * Production keys accept the domain, its subdomains and the extra domains
 * (and their subdomains).
 *
 * @param {Pick<Site, "environment"|"domain"|"allowedHostnames">} site
 * @param {string} hostname
 */
export function hostAllowed(site, hostname) {
  if (site.environment === "development") return true;
  const host = String(hostname ?? "").toLowerCase().replace(/\.$/, "");
  const matches = (allowed) => host === allowed || host.endsWith(`.${allowed}`);
  return matches(site.domain) || site.allowedHostnames.some(matches);
}
