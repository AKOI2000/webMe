// Abuse protection for POST /e, on top of what the handler already checks
// (64 KB body, 50 events, schema, bots, unknown keys cached, allowed domains).
//
// Rate limits use Cloudflare's rate-limit bindings (wrangler.jsonc
// "ratelimits"): counters kept at the edge, per location, so they're cheap and
// approximate. Both fail open: if a binding is missing or errors, the event
// goes through, so analytics never breaks because of the limiter.
//
//   IP_LIMITER   per client IP, every request, before the body is read
//   KEY_LIMITER  per site key, after parsing: one site can't flood the queue

/** Must match wrangler.jsonc. Generous: offices and mobile networks share IPs. */
export const IP_LIMIT_PER_MINUTE = 600;
export const KEY_LIMIT_PER_MINUTE = 6000;
/** A page sends one site key; a few allow for unusual setups. Random keys flooding lookups don't get through. */
export const MAX_KEYS_PER_REQUEST = 5;

/**
 * @param {{ limit: (options: { key: string }) => Promise<{ success: boolean }> } | undefined} limiter
 * @param {string} key
 */
export async function allowed(limiter, key) {
  if (!limiter) return true;
  try {
    const { success } = await limiter.limit({ key });
    return success;
  } catch (error) {
    console.error("rate limiter failed; letting the request through", error);
    return true;
  }
}

// ───────── Monthly usage ─────────
// The workspace's events this UTC month, cached a minute per isolate, so a
// workspace can go slightly past its limit before the Worker notices.

const USAGE_TTL_MS = 60_000;
/** @type {Map<string, { events: number, month: string, expires: number }>} */
const usageCache = new Map();

/**
 * Has this site's workspace used its monthly allowance?
 * @param {(text: string, params: unknown[]) => Promise<any[]>} query
 * @param {{ workspaceId: string, monthlyEventLimit: number }} site
 */
export async function overMonthlyLimit(query, site, now = Date.now()) {
  const month = new Date(now).toISOString().slice(0, 7) + "-01";
  let hit = usageCache.get(site.workspaceId);
  if (!hit || hit.expires <= now || hit.month !== month) {
    const rows = await query(`SELECT events FROM usage_monthly WHERE "workspaceId" = $1 AND month = $2::date`, [site.workspaceId, month]);
    hit = { events: rows[0]?.events ?? 0, month, expires: now + USAGE_TTL_MS };
    if (usageCache.size >= 5000) usageCache.delete(usageCache.keys().next().value);
    usageCache.set(site.workspaceId, hit);
  }
  return hit.events >= site.monthlyEventLimit;
}

/** For tests. */
export function clearUsageCache() {
  usageCache.clear();
}

/** "1 January" for the message: when the allowance resets (UTC). */
export function nextMonthLabel(now = Date.now()) {
  const d = new Date(now);
  const next = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1));
  return next.toLocaleDateString("en-GB", { day: "numeric", month: "long", timeZone: "UTC" });
}
