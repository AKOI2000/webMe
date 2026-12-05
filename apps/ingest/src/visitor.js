// Anonymous visitor IDs (docs/how-we-count.md § Visitors).

const encoder = new TextEncoder();

async function sha256Hex(input) {
  const digest = await crypto.subtle.digest("SHA-256", encoder.encode(input));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/**
 * Cookieless mode: sha256(daily salt + website + IP + user-agent), truncated
 * to 128 bits. The IP is only used here, in memory. Once the day's salt is
 * deleted (after 48h) the ID can't be linked back to anything.
 */
export async function cookielessVisitorId({ salt, websiteId, ip, userAgent }) {
  return (await sha256Hex(`${salt}|${websiteId}|${ip}|${userAgent}`)).slice(0, 32);
}

/**
 * Identified mode: the site's own ID, hashed with the website ID so we never
 * store raw user IDs and the same ID on two sites can't be joined.
 * Prefixed "i" so it can never collide with a cookieless ID.
 */
export async function identifiedVisitorId({ websiteId, visitorId }) {
  return `i${(await sha256Hex(`${websiteId}|${visitorId}`)).slice(0, 31)}`;
}

/** 32 random bytes, hex encoded: a new daily salt. */
export function newSalt() {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
}
