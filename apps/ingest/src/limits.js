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
