// User-agent parsing: browser, OS and bot detection. Deliberately small (full
// UA libraries add 30-100 KB to the Worker). Only name + major version are
// kept; the raw user-agent is never stored (docs/how-we-count.md).

// Crawlers, previews, monitors, headless browsers and HTTP libraries.
const BOT_PATTERN = new RegExp(
  [
    "bot\\/", "bot\\b", "crawl", "spider", "slurp", "mediapartners", "facebookexternalhit",
    "facebookcatalog", "embedly", "quora link preview", "pinterest\\/", "bingpreview",
    "headlesschrome", "phantomjs", "puppeteer", "playwright", "selenium", "lighthouse",
    "pagespeed", "gtmetrix", "pingdom", "uptimerobot", "statuscake", "python-requests",
    "python-urllib", "aiohttp", "httpx", "curl\\/", "wget\\/", "go-http-client", "java\\/",
    "okhttp", "axios\\/", "node-fetch", "undici", "libwww", "scrapy", "httpclient",
    "feedfetcher", "whatsapp", "yandex(?:bot|images)", "baiduspider", "petalbot", "semrush",
    "ahrefs", "bytespider", "gptbot", "claudebot", "ccbot", "perplexity",
  ].join("|"),
  "i"
);

/** True for crawlers, link previews, monitors, scripts and empty user-agents. */
export function isBot(userAgent) {
  const ua = String(userAgent ?? "");
  return ua.length < 10 || BOT_PATTERN.test(ua);
}

// Order matters: Chromium-based browsers also say "Chrome", and Chrome also says "Safari".
const BROWSERS = [
  ["Edge", /Edg(?:e|A|iOS)?\/(\d+)/],
  ["Opera", /(?:OPR|Opera)\/(\d+)/],
  ["Samsung Internet", /SamsungBrowser\/(\d+)/],
  ["Yandex", /YaBrowser\/(\d+)/],
  ["Vivaldi", /Vivaldi\/(\d+)/],
  ["Firefox", /(?:Firefox|FxiOS)\/(\d+)/],
  ["Chrome", /(?:CriOS|Chrome)\/(\d+)/],
  ["Safari", /Version\/(\d+)[\d.]*.*Safari\//],
];

const WINDOWS_VERSIONS = { "10.0": "10", "6.3": "8.1", "6.2": "8", "6.1": "7" };

/**
 * @param {string} userAgent
 * @returns {{ browser: string|null, browserVersion: string|null, os: string|null, osVersion: string|null }}
 */
export function parseUserAgent(userAgent) {
  const ua = String(userAgent ?? "");
  let browser = null;
  let browserVersion = null;
  for (const [name, pattern] of BROWSERS) {
    const m = pattern.exec(ua);
    if (m) {
      browser = name;
      browserVersion = m[1];
      break;
    }
  }

  let os = null;
  let osVersion = null;
  let m;
  if ((m = /Windows NT (\d+\.\d+)/.exec(ua))) {
    os = "Windows";
    osVersion = WINDOWS_VERSIONS[m[1]] ?? null;
  } else if ((m = /iPad.*? OS (\d+)/.exec(ua))) {
    os = "iPadOS";
    osVersion = m[1];
  } else if ((m = /(?:iPhone|iPod).*? OS (\d+)/.exec(ua))) {
    os = "iOS";
    osVersion = m[1];
  } else if ((m = /Android (\d+)/.exec(ua))) {
    os = "Android";
    osVersion = m[1];
  } else if (/CrOS/.test(ua)) {
    os = "ChromeOS";
  } else if ((m = /Mac OS X (\d+)[._](\d+)/.exec(ua))) {
    os = "macOS";
    osVersion = `${m[1]}.${m[2]}`;
  } else if (/Linux/.test(ua)) {
    os = "Linux";
  }

  return { browser, browserVersion, os, osVersion };
}
