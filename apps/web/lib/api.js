import "server-only";
import { unstable_rethrow } from "next/navigation";
import { z } from "zod";
import { prisma } from "@whoslooking/db";
import { API_KEY_PREFIX, hashKey } from "./api-keys";
import { MAX_RANGE_DAYS, PRESETS, resolveRange } from "./range";

// The stats API (/api/v1): what every endpoint shares. A request needs a
// secret key (Authorization: Bearer sk_…), which picks the website. Browsers
// are refused, so a key never ends up in page source. Each key gets
// RATE_LIMIT requests a minute. Errors are { error: <code>, message }, like
// the ingestion endpoint's. Reference: docs/stats-api.md.

export const RATE_LIMIT = 120;
const MAX_HOURLY_DAYS = 31;

export class ApiError extends Error {
  /** @param {number} status @param {string} code @param {string} message */
  constructor(status, code, message, headers = {}) {
    super(message);
    this.status = status;
    this.code = code;
    this.headers = headers;
  }
}

const json = (status, body, headers = {}) =>
  Response.json(body, { status, headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff", ...headers } });

/**
 * Wrap a route handler: refuse browsers, check the key, apply the rate limit,
 * and turn the handler's return value (or ApiError) into JSON.
 * @param {(ctx: { website: { id: string, domain: string, timezone: string }, params: Record<string, string>, query: URLSearchParams }) => Promise<object>} handler
 */
export function apiRoute(handler) {
  return async (request, context) => {
    let headers = {};
    try {
      refuseBrowsers(request);
      const key = await authenticate(request);
      headers = await rateLimit(key.id);
      const body = await handler({
        website: key.website,
        params: context?.params ? await context.params : {},
        query: new URL(request.url).searchParams,
      });
      return json(200, body, headers);
    } catch (error) {
      unstable_rethrow(error); // Next's own signals (e.g. "this route is dynamic") aren't ours to answer
      if (error instanceof ApiError) return json(error.status, { error: error.code, message: error.message }, { ...headers, ...error.headers });
      console.error("stats API failed", error);
      return json(500, { error: "internal_error", message: "Something went wrong on our side. Try again in a moment." }, headers);
    }
  };
}

/** Browsers always send Origin or Sec-Fetch-Site; servers (curl, Node fetch) don't. */
function refuseBrowsers(request) {
  if (request.headers.get("origin") || request.headers.get("sec-fetch-site")) {
    throw new ApiError(
      403,
      "browser_not_allowed",
      "The stats API only answers servers: in a browser, your secret key would be visible to every visitor. Call it from your backend (a server component, route handler or API route) and send your page the numbers."
    );
  }
}

async function authenticate(request) {
  const match = /^Bearer\s+(\S+)\s*$/i.exec(request.headers.get("authorization") ?? "");
  if (!match) {
    throw new ApiError(401, "missing_key", "Send your secret key in the Authorization header: Authorization: Bearer sk_…. Create one on the website's API page.");
  }
  const token = match[1];
  if (/^pk_(live|test)_/.test(token)) {
    throw new ApiError(401, "wrong_key_type", "That's a public site key (pk_…), used by the tracking script. The stats API needs a secret key (sk_…) from the website's API page.");
  }
  const key = token.startsWith(API_KEY_PREFIX)
    ? await prisma.apiKey.findUnique({
        where: { hash: hashKey(token) },
        select: { id: true, revokedAt: true, website: { select: { id: true, domain: true, timezone: true } } },
      })
    : null;
  if (!key) throw new ApiError(401, "invalid_key", "That key isn't valid. Copy it again from the website's API page; keys are only shown once, so create a new one if you've lost it.");
  if (key.revokedAt) throw new ApiError(401, "revoked_key", "That key was revoked. Create a new one on the website's API page.");
  return key;
}

/** Fixed one-minute windows per key, counted in Postgres (works across server instances). */
async function rateLimit(keyId) {
  const [[row]] = await Promise.all([
    prisma.$queryRawUnsafe(
      `INSERT INTO api_rate_limit ("keyId", "window", count) VALUES ($1, date_trunc('minute', now()), 1)
       ON CONFLICT ("keyId", "window") DO UPDATE SET count = api_rate_limit.count + 1
       RETURNING count, extract(epoch FROM "window")::float8 AS "windowStart"`,
      keyId
    ),
    prisma.$executeRawUnsafe(
      `UPDATE api_key SET "lastUsedAt" = now() WHERE id = $1 AND ("lastUsedAt" IS NULL OR "lastUsedAt" < now() - interval '1 minute')`,
      keyId
    ),
  ]);
  // Now and then, forget windows older than an hour.
  if (Math.random() < 0.02) await prisma.$executeRawUnsafe(`DELETE FROM api_rate_limit WHERE "window" < now() - interval '1 hour'`);

  const reset = Math.ceil(row.windowStart + 60);
  const headers = {
    "X-RateLimit-Limit": String(RATE_LIMIT),
    "X-RateLimit-Remaining": String(Math.max(0, RATE_LIMIT - row.count)),
    "X-RateLimit-Reset": String(reset),
  };
  if (row.count > RATE_LIMIT) {
    const wait = Math.max(1, reset - Math.floor(Date.now() / 1000));
    throw new ApiError(429, "rate_limited", `Too many requests: ${RATE_LIMIT} a minute per key. Try again in ${wait} s, or cache the results on your side.`, {
      ...headers,
      "Retry-After": String(wait),
    });
  }
  return headers;
}

// ───────── Query parameters ─────────

const day = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "use YYYY-MM-DD")
  .refine((s) => !Number.isNaN(Date.parse(`${s}T00:00:00Z`)) && new Date(`${s}T00:00:00Z`).toISOString().startsWith(s), "isn't a real date");

const SHARED = {
  range: z.enum(PRESETS.map((p) => p.id)).optional(),
  from: day.optional(),
  to: day.optional(),
  env: z.enum(["production", "development"]).default("production"),
};

/** Extra parameters per endpoint. */
export const PARAMS = {
  limit: { limit: z.coerce.number().int().min(1).max(100).default(10) },
  interval: { interval: z.enum(["hour", "day"]).optional() },
  envOnly: { env: SHARED.env },
};

function describeIssue(issue) {
  if (issue.code === "unrecognized_keys") return `Unknown parameter${issue.keys.length > 1 ? "s" : ""}: ${issue.keys.join(", ")}.`;
  const name = issue.path.join(".");
  if (issue.code === "invalid_value") return `${name} must be one of: ${issue.values.join(", ")}.`;
  return `${name}: ${issue.message}.`;
}

/**
 * Validate the query string. With dates, `website.timezone` turns them into a
 * range (see lib/range.js). Unknown parameters are refused, so a typo doesn't
 * silently fall back to a default.
 * @param {URLSearchParams} query
 * @param {{ timezone: string }} website
 * @param {Record<string, z.ZodType>} [extra]
 * @param {{ dates?: boolean }} [options]
 */
export function parseQuery(query, website, extra = {}, { dates = true } = {}) {
  const shape = dates ? { ...SHARED, ...extra } : { ...extra };
  const parsed = z.strictObject(shape).safeParse(Object.fromEntries(query));
  if (!parsed.success) throw new ApiError(400, "invalid_parameter", describeIssue(parsed.error.issues[0]));
  const values = parsed.data;
  if (!dates) return { values };

  if (Boolean(values.from) !== Boolean(values.to)) throw new ApiError(400, "invalid_parameter", "Send from and to together (YYYY-MM-DD, inclusive), or use range.");
  if (values.from && values.range) throw new ApiError(400, "invalid_parameter", "Use either range or from and to, not both.");
  if (values.from) {
    if (values.from > values.to) throw new ApiError(400, "invalid_parameter", "from must be on or before to.");
    const days = (Date.parse(values.to) - Date.parse(values.from)) / 86400000 + 1;
    if (days > MAX_RANGE_DAYS) throw new ApiError(400, "invalid_parameter", `A range can cover up to ${MAX_RANGE_DAYS} days.`);
  }
  const range = resolveRange({ range: values.range, from: values.from, to: values.to }, website.timezone);
  if (values.interval === "hour" && range.days > MAX_HOURLY_DAYS) {
    throw new ApiError(400, "invalid_parameter", `interval=hour covers up to ${MAX_HOURLY_DAYS} days. Use interval=day for longer ranges.`);
  }
  return { values, range };
}

/** The part of every answer that says what was asked. */
export function describe(website, env, range) {
  const out = { website: { id: website.id, domain: website.domain, timezone: website.timezone }, environment: env };
  if (range) out.range = { preset: range.preset, from: range.first, to: range.last, timezone: website.timezone };
  return out;
}

/** Report metrics as the API names them. */
export function apiMetrics(m) {
  return {
    visitors: m.visitors,
    visits: m.sessions,
    pageviews: m.pageviews,
    bounceRate: m.bounceRate == null ? null : Math.round(m.bounceRate * 10000) / 10000,
    visitDuration: m.avgDuration == null ? null : Math.round(m.avgDuration),
  };
}
