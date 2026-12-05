// Ingestion Worker.
//   POST /e        events from the tracking script (one event or a batch)
//   GET  /health   liveness check
//   queue          batched insert into Neon
//   scheduled      daily: delete salts older than 48h
//
// Never stored: IP address, raw user-agent, full referrer, query strings
// (except the website's allow-listed params). See docs/how-we-count.md.

import { neon } from "@neondatabase/serverless";
import { parseIncoming, LIMITS } from "@repo/schema";
import { isBot, parseUserAgent } from "./ua.js";
import { normalizePageUrl, externalReferrerHost, deviceType, countryCode } from "./normalize.js";
import { cookielessVisitorId, identifiedVisitorId } from "./visitor.js";
import { lookupSite, hostAllowed } from "./sites.js";
import { getDailySalt, deleteOldSalts } from "./salt.js";
import { insertEvents } from "./store.js";

const MAX_BODY_BYTES = 64 * 1024;

// The endpoint is public and uses no cookies, so any origin may call it.
// Which sites may send for a key is enforced per event (hostAllowed).
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
  "Access-Control-Max-Age": "86400",
};

function json(status, body) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS, "Content-Type": "application/json", "X-Content-Type-Options": "nosniff", "Cache-Control": "no-store" },
  });
}

/** A Neon query function: (text, params) → rows. */
function db(env) {
  const sql = neon(env.DATABASE_URL);
  return (text, params) => sql.query(text, params);
}

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);

    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
    if (pathname === "/health" && request.method === "GET") return json(200, { ok: true });
    if (pathname !== "/e") return json(404, { error: "not_found", message: "Send events to POST /e." });
    if (request.method !== "POST") return json(405, { error: "method_not_allowed", message: "Use POST." });

    try {
      return await handleEvents(request, env);
    } catch (error) {
      console.error("ingest failed", error);
      return json(500, { error: "internal_error", message: "Something went wrong on our side. The event wasn't saved." });
    }
  },

  async queue(batch, env) {
    const rows = batch.messages.flatMap((message) => message.body.rows);
    // On failure this throws, and the whole batch is retried (then dead-lettered).
    const inserted = await insertEvents(db(env), rows);
    console.log(`inserted ${inserted} events from ${batch.messages.length} messages`);
  },

  async scheduled(_controller, env) {
    const deleted = await deleteOldSalts(db(env));
    console.log(`deleted ${deleted} old salts`);
  },
};

async function handleEvents(request, env) {
  // ── Read and validate the body
  const declared = Number(request.headers.get("content-length") ?? 0);
  if (declared > MAX_BODY_BYTES) return tooLarge();
  // text/plain is accepted too: navigator.sendBeacon sends it without a CORS preflight.
  const body = await request.text();
  if (body.length > MAX_BODY_BYTES) return tooLarge();

  let payload;
  try {
    payload = JSON.parse(body);
  } catch {
    return json(400, { error: "invalid_json", message: "The request body isn't valid JSON." });
  }

  const parsed = parseIncoming(payload);
  if (!parsed.ok) {
    return json(400, {
      error: "invalid_payload",
      message: "The event doesn't match the expected format.",
      details: parsed.errors,
    });
  }

  // ── Bots: answer normally, store nothing
  const userAgent = request.headers.get("user-agent") ?? "";
  if (isBot(userAgent)) {
    return json(202, { accepted: 0, ignored: parsed.events.length, reason: "bot" });
  }

  // ── Check each event's key and hostname
  const query = db(env);
  const origin = originHost(request.headers.get("origin"));
  const accepted = [];
  const rejected = [];

  for (const [index, event] of parsed.events.entries()) {
    const site = await lookupSite(query, event.site_key);
    if (!site) {
      rejected.push({ index, error: "unknown_key", message: "This site key doesn't exist. Copy it again from the website's page." });
      continue;
    }
    if (site.revoked) {
      rejected.push({ index, error: "revoked_key", message: "This site key was revoked. Use the website's current key." });
      continue;
    }
    const pageHost = new URL(event.url).hostname;
    if (!hostAllowed(site, pageHost) || (origin && !hostAllowed(site, origin))) {
      rejected.push({
        index,
        error: "domain_not_allowed",
        message: `Events for this key are only accepted from ${site.domain}. Add other domains in the website's settings, or use the development key for local testing.`,
      });
      continue;
    }
    accepted.push({ event, site });
  }

  if (accepted.length === 0) {
    const status = rejected.some((r) => r.error === "domain_not_allowed") ? 403 : 401;
    return json(status, { error: rejected[0].error, message: rejected[0].message, rejected });
  }

  // ── Enrich and queue
  const now = Date.now();
  const context = {
    now,
    userAgent,
    ua: parseUserAgent(userAgent),
    ip: request.headers.get("cf-connecting-ip") ?? "0.0.0.0",
    country: countryCode(request.cf?.country),
    salt: accepted.some(({ event, site }) => !(site.identifiedMode && event.visitor_id))
      ? await getDailySalt(query, now)
      : null,
  };
  const rows = await Promise.all(accepted.map(({ event, site }) => toRow(event, site, context)));
  await env.EVENTS.send({ rows });

  return json(202, rejected.length ? { accepted: rows.length, rejected } : { accepted: rows.length });
}

/** One validated event → one `event` table row. */
async function toRow(event, site, ctx) {
  const page = normalizePageUrl(event.url, site.keepQueryParams);
  const visitorId =
    site.identifiedMode && event.visitor_id
      ? await identifiedVisitorId({ websiteId: site.websiteId, visitorId: event.visitor_id })
      : await cookielessVisitorId({ salt: ctx.salt, websiteId: site.websiteId, ip: ctx.ip, userAgent: ctx.userAgent });
  const clientAt =
    event.timestamp && Math.abs(event.timestamp - ctx.now) <= LIMITS.maxClockSkewMs
      ? new Date(event.timestamp).toISOString()
      : null;

  return {
    websiteId: site.websiteId,
    environment: site.environment,
    receivedAt: new Date(ctx.now).toISOString(),
    clientAt,
    type: event.type,
    name: event.type === "custom" ? event.name : null,
    hostname: page.hostname,
    path: page.path,
    query: page.query,
    title: event.title ?? null,
    referrerHost: externalReferrerHost(event.referrer, page.hostname, site),
    utmSource: page.utmSource,
    utmMedium: page.utmMedium,
    utmCampaign: page.utmCampaign,
    utmContent: page.utmContent,
    utmTerm: page.utmTerm,
    ref: page.ref,
    visitorId,
    country: ctx.country,
    browser: ctx.ua.browser,
    browserVersion: ctx.ua.browserVersion,
    os: ctx.ua.os,
    osVersion: ctx.ua.osVersion,
    deviceType: deviceType(event.screen_width),
    screenWidth: event.screen_width ?? null,
    props: event.type === "custom" && event.props ? event.props : null,
    debug: event.debug === true,
  };
}

function originHost(origin) {
  if (!origin || origin === "null") return null;
  try {
    return new URL(origin).hostname;
  } catch {
    return null;
  }
}

function tooLarge() {
  return json(413, { error: "payload_too_large", message: `Requests are limited to ${MAX_BODY_BYTES / 1024} KB. Send fewer events per batch.` });
}
