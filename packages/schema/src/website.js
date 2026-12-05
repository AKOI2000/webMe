import { z } from "zod";

/** Workspace limits from the spec (§ free tier). */
export const WEBSITE_LIMITS = {
  maxWebsitesPerWorkspace: 5,
  maxNameLength: 60,
  maxAllowedHostnames: 20,
  maxKeepQueryParams: 20,
  /** Free plan keeps raw events for 30 days (spec). */
  retentionDays: 30,
};

/** Query params the ingestion endpoint always extracts, so keeping them is pointless. */
export const EXTRACTED_QUERY_PARAMS = Object.freeze([
  "utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term", "ref", "source",
]);

const QUERY_PARAM_NAME = /^[A-Za-z0-9_.\-[\]]{1,64}$/;

/**
 * Public site keys: "pk_live_…" (production) or "pk_test_…" (development),
 * followed by 24 URL-safe random characters. Shared by key generation and
 * the event schema so ingestion can reject malformed keys before a DB lookup.
 */
export const SITE_KEY_PATTERN = /^pk_(live|test)_[A-Za-z0-9_-]{24}$/;

/** Prefix for an environment's keys. */
export function siteKeyPrefix(kind) {
  return kind === "production" ? "pk_live_" : "pk_test_";
}

const HOSTNAME_LABEL = /^(?!-)[a-z0-9-]{1,63}(?<!-)$/;

/**
 * Turn what a person types into a bare hostname, or null if it isn't one.
 *   "https://www.Example.com/pricing?x=1" → "example.com"
 *   "blog.example.co.uk"                  → "blog.example.co.uk"
 * Strips protocol, path, query, port and a leading "www." (the site's
 * subdomains are allowed anyway). Unicode domains become punycode.
 * Rejects IPs, localhost and single-label names: development traffic uses
 * the development environment's key instead.
 *
 * @param {string} input
 * @returns {string | null}
 */
export function normalizeDomain(input) {
  const raw = String(input ?? "").trim();
  if (!raw || raw.length > 253 || /\s/.test(raw)) return null;

  let hostname;
  try {
    const withProtocol = /^[a-z][a-z0-9+.-]*:\/\//i.test(raw) ? raw : `https://${raw}`;
    const url = new URL(withProtocol);
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    if (url.username || url.password) return null;
    hostname = url.hostname.toLowerCase().replace(/\.$/, "");
  } catch {
    return null;
  }

  if (hostname.startsWith("www.")) hostname = hostname.slice(4);
  if (hostname === "localhost" || hostname.endsWith(".localhost")) return null;
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(hostname) || hostname.startsWith("[")) return null;

  const labels = hostname.split(".");
  if (labels.length < 2) return null;
  if (!labels.every((label) => HOSTNAME_LABEL.test(label))) return null;
  // The top-level label is letters (or punycode), never all digits.
  if (/^\d+$/.test(labels.at(-1))) return null;
  return hostname;
}

/** @param {string} tz */
export function isValidTimezone(tz) {
  if (tz === "UTC") return true;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

const nameField = z
    .string()
    .trim()
    .min(1, "Enter a name for this website.")
    .max(WEBSITE_LIMITS.maxNameLength, `Keep the name under ${WEBSITE_LIMITS.maxNameLength} characters.`);

const domainField = z
    .string()
    .transform((value, ctx) => {
      const domain = normalizeDomain(value);
      if (!domain) {
        ctx.addIssue({
          code: "custom",
          message: "Enter a domain like example.com. Localhost and IP addresses aren't needed: use the development key for those.",
        });
        return z.NEVER;
      }
      return domain;
    });

const timezoneField = z
    .string()
    .trim()
    .refine(isValidTimezone, "Choose a timezone from the list.");

/** Split a textarea / comma list into trimmed, non-empty, unique entries. */
function splitList(value) {
  const items = String(value ?? "")
    .split(/[\s,]+/)
    .map((item) => item.trim())
    .filter(Boolean);
  return [...new Set(items)];
}

/** What the "Add website" form submits, cleaned up. */
export const NewWebsiteSchema = z.object({
  name: nameField,
  domain: domainField,
  timezone: timezoneField,
});

/** What the website settings form submits, cleaned up. */
export const WebsiteSettingsSchema = z
  .object({
    name: nameField,
    domain: domainField,
    timezone: timezoneField,
    allowedHostnames: z.string().optional().transform((value, ctx) => {
      const entries = splitList(value);
      if (entries.length > WEBSITE_LIMITS.maxAllowedHostnames) {
        ctx.addIssue({ code: "custom", message: `Add at most ${WEBSITE_LIMITS.maxAllowedHostnames} extra domains.` });
        return z.NEVER;
      }
      const hosts = [];
      for (const entry of entries) {
        const host = normalizeDomain(entry);
        if (!host) {
          ctx.addIssue({ code: "custom", message: `"${entry}" isn't a domain. Use one domain per line, like shop.example.net.` });
          return z.NEVER;
        }
        hosts.push(host);
      }
      return [...new Set(hosts)];
    }),
    keepQueryParams: z.string().optional().transform((value, ctx) => {
      const params = splitList(value);
      if (params.length > WEBSITE_LIMITS.maxKeepQueryParams) {
        ctx.addIssue({ code: "custom", message: `Keep at most ${WEBSITE_LIMITS.maxKeepQueryParams} parameters.` });
        return z.NEVER;
      }
      const bad = params.find((p) => !QUERY_PARAM_NAME.test(p));
      if (bad) {
        ctx.addIssue({ code: "custom", message: `"${bad}" isn't a valid parameter name.` });
        return z.NEVER;
      }
      // Campaign params are extracted anyway; drop them silently.
      return params.filter((p) => !EXTRACTED_QUERY_PARAMS.includes(p.toLowerCase()));
    }),
    identifiedMode: z.union([z.literal("on"), z.literal("true"), z.literal(""), z.boolean()]).optional()
      .transform((value) => value === true || value === "on" || value === "true"),
  })
  // The primary domain and its subdomains are always allowed; don't store them twice.
  .transform((data) => ({
    ...data,
    allowedHostnames: data.allowedHostnames.filter(
      (h) => h !== data.domain && !h.endsWith(`.${data.domain}`)
    ),
  }));

/**
 * Validate form input. Returns { ok: true, data } or { ok: false, errors }
 * where errors maps each field to its first message.
 */
export function parseNewWebsite(input) {
  return toFieldResult(NewWebsiteSchema.safeParse(input));
}

/** Validate the settings form. Same result shape as parseNewWebsite. */
export function parseWebsiteSettings(input) {
  return toFieldResult(WebsiteSettingsSchema.safeParse(input));
}

function toFieldResult(result) {
  if (result.success) return { ok: true, data: result.data };
  const errors = {};
  for (const issue of result.error.issues) {
    const field = String(issue.path[0] ?? "form");
    errors[field] ??= issue.message;
  }
  return { ok: false, errors };
}
