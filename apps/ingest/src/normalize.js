// URL normalisation and per-event derived fields (docs/how-we-count.md).

const MAX_PATH = 1024;
const MAX_PARAM = 200;

const clip = (value, max) => (value == null ? null : String(value).slice(0, max) || null);
const stripWww = (host) => (host.startsWith("www.") ? host.slice(4) : host);

/**
 * Clean a page URL: lower-case host, drop the fragment, drop the trailing
 * slash (except "/"), pull out campaign tags, and keep only allow-listed
 * query params (sorted, so the same page always produces the same string).
 *
 * @param {string} rawUrl  already validated as an absolute http(s) URL
 * @param {string[]} keepParams  the website's "query parameters to keep"
 */
export function normalizePageUrl(rawUrl, keepParams = []) {
  const url = new URL(rawUrl);
  const hostname = url.hostname.toLowerCase().replace(/\.$/, "");

  let path = url.pathname || "/";
  if (path.length > 1) path = path.replace(/\/+$/, "") || "/";

  const params = url.searchParams;
  const first = (...names) => {
    for (const name of names) {
      const value = params.get(name);
      if (value) return clip(value.trim(), MAX_PARAM);
    }
    return null;
  };

  const keep = new Set(keepParams);
  const kept = new URLSearchParams();
  for (const [key, value] of params) if (keep.has(key)) kept.append(key, value.slice(0, MAX_PARAM));
  kept.sort();

  return {
    hostname,
    path: path.slice(0, MAX_PATH),
    query: kept.toString() || null,
    utmSource: first("utm_source"),
    utmMedium: first("utm_medium"),
    utmCampaign: first("utm_campaign"),
    utmContent: first("utm_content"),
    utmTerm: first("utm_term"),
    ref: first("ref", "source"),
  };
}

/**
 * The referrer's hostname (www. removed) when it's a different website, else
 * null. Internal navigation (same host, the site's domain or its subdomains,
 * or its extra domains) never counts as a source.
 *
 * @param {string|undefined} referrer
 * @param {string} pageHostname
 * @param {{ domain: string, allowedHostnames: string[] }} site
 */
export function externalReferrerHost(referrer, pageHostname, site) {
  if (!referrer) return null;
  let host;
  try {
    host = stripWww(new URL(referrer).hostname.toLowerCase().replace(/\.$/, ""));
  } catch {
    return null;
  }
  if (!host) return null;
  const sameSite = (h) => host === h || host.endsWith(`.${h}`);
  if (host === stripWww(pageHostname) || sameSite(site.domain) || site.allowedHostnames.some(sameSite)) {
    return null;
  }
  return host.slice(0, 253);
}

/** Device type from the reported screen width (docs/how-we-count.md). */
export function deviceType(screenWidth) {
  if (typeof screenWidth !== "number" || screenWidth <= 0) return "unknown";
  if (screenWidth < 576) return "mobile";
  if (screenWidth < 992) return "tablet";
  return "desktop";
}

/** Cloudflare country code, or null for unknown / Tor ("XX", "T1"). */
export function countryCode(value) {
  const code = String(value ?? "").toUpperCase();
  return /^[A-Z]{2}$/.test(code) && code !== "XX" && code !== "T1" ? code : null;
}
