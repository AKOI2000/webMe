import { z } from "zod";

/** Workspace limits from the spec (§ free tier). */
export const WEBSITE_LIMITS = {
  maxWebsitesPerWorkspace: 5,
  maxNameLength: 60,
};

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

/** What the "Add website" form submits, cleaned up. */
export const NewWebsiteSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Enter a name for this website.")
    .max(WEBSITE_LIMITS.maxNameLength, `Keep the name under ${WEBSITE_LIMITS.maxNameLength} characters.`),
  domain: z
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
    }),
  timezone: z
    .string()
    .trim()
    .refine(isValidTimezone, "Choose a timezone from the list."),
});

/**
 * Validate form input. Returns { ok: true, data } or { ok: false, errors }
 * where errors maps each field to its first message.
 */
export function parseNewWebsite(input) {
  const result = NewWebsiteSchema.safeParse(input);
  if (result.success) return { ok: true, data: result.data };
  const errors = {};
  for (const issue of result.error.issues) {
    const field = String(issue.path[0] ?? "form");
    errors[field] ??= issue.message;
  }
  return { ok: false, errors };
}
