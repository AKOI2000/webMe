-- Phase 4: sessions and hourly rollups (docs/how-we-count.md).

-- CreateEnum
CREATE TYPE "StatsDimension" AS ENUM ('total', 'page', 'event', 'source', 'utm_medium', 'utm_campaign', 'country', 'device', 'browser', 'os');

-- CreateTable
CREATE TABLE "visit_session" (
    "id" BIGSERIAL NOT NULL,
    "websiteId" TEXT NOT NULL,
    "environment" "EnvironmentKind" NOT NULL,
    "visitorId" TEXT NOT NULL,
    "startedAt" TIMESTAMPTZ(3) NOT NULL,
    "endedAt" TIMESTAMPTZ(3) NOT NULL,
    "durationSeconds" INTEGER NOT NULL,
    "pageviews" INTEGER NOT NULL,
    "customEvents" INTEGER NOT NULL,
    "bounce" BOOLEAN NOT NULL,
    "entryPath" TEXT,
    "exitPath" TEXT,
    "source" TEXT NOT NULL,
    "referrerHost" TEXT,
    "utmMedium" TEXT,
    "utmCampaign" TEXT,
    "country" CHAR(2),
    "browser" TEXT,
    "os" TEXT,
    "deviceType" "DeviceType" NOT NULL,

    CONSTRAINT "visit_session_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "stats_hourly" (
    "websiteId" TEXT NOT NULL,
    "environment" "EnvironmentKind" NOT NULL,
    "hour" TIMESTAMPTZ(3) NOT NULL,
    "dimension" "StatsDimension" NOT NULL,
    "value" TEXT NOT NULL,
    "pageviews" INTEGER NOT NULL DEFAULT 0,
    "customEvents" INTEGER NOT NULL DEFAULT 0,
    "sessions" INTEGER NOT NULL DEFAULT 0,
    "bounces" INTEGER NOT NULL DEFAULT 0,
    "durationSeconds" INTEGER NOT NULL DEFAULT 0,
    "entries" INTEGER NOT NULL DEFAULT 0,
    "exits" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "stats_hourly_pkey" PRIMARY KEY ("websiteId","environment","hour","dimension","value")
);

-- CreateIndex
CREATE INDEX "visit_session_websiteId_environment_startedAt_idx" ON "visit_session"("websiteId", "environment", "startedAt");

-- CreateIndex
CREATE INDEX "visit_session_startedAt_idx" ON "visit_session"("startedAt");

-- CreateIndex
CREATE INDEX "stats_hourly_hour_idx" ON "stats_hourly"("hour");

-- AddForeignKey
ALTER TABLE "visit_session" ADD CONSTRAINT "visit_session_websiteId_fkey" FOREIGN KEY ("websiteId") REFERENCES "website"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stats_hourly" ADD CONSTRAINT "stats_hourly_websiteId_fkey" FOREIGN KEY ("websiteId") REFERENCES "website"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Friendly source name for a referrer host (already without "www.").
-- Used by the rollup job; known search engines, social sites and AI assistants
-- are grouped (google.co.uk and google.com are both "Google"), anything else
-- keeps its host.
CREATE OR REPLACE FUNCTION whoslooking_source_name(host text) RETURNS text
LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $$
  SELECT CASE
    WHEN host IS NULL OR host = '' THEN NULL
    WHEN host = 'gemini.google.com' THEN 'Gemini'
    WHEN host ~ '(^|\.)google\.[a-z.]+$' THEN 'Google'
    WHEN host ~ '(^|\.)bing\.com$' THEN 'Bing'
    WHEN host ~ '(^|\.)duckduckgo\.com$' THEN 'DuckDuckGo'
    WHEN host ~ '(^|\.)yahoo\.[a-z.]+$' THEN 'Yahoo'
    WHEN host ~ '(^|\.)yandex\.[a-z.]+$' THEN 'Yandex'
    WHEN host ~ '(^|\.)baidu\.com$' THEN 'Baidu'
    WHEN host ~ '(^|\.)ecosia\.org$' THEN 'Ecosia'
    WHEN host = 'search.brave.com' THEN 'Brave Search'
    WHEN host ~ '(^|\.)(facebook\.com|fb\.com|fb\.me)$' THEN 'Facebook'
    WHEN host ~ '(^|\.)instagram\.com$' THEN 'Instagram'
    WHEN host ~ '(^|\.)(x\.com|twitter\.com|t\.co)$' THEN 'X (Twitter)'
    WHEN host ~ '(^|\.)(linkedin\.com|lnkd\.in)$' THEN 'LinkedIn'
    WHEN host ~ '(^|\.)reddit\.com$' THEN 'Reddit'
    WHEN host ~ '(^|\.)(youtube\.com|youtu\.be)$' THEN 'YouTube'
    WHEN host ~ '(^|\.)tiktok\.com$' THEN 'TikTok'
    WHEN host ~ '(^|\.)pinterest\.[a-z.]+$' THEN 'Pinterest'
    WHEN host ~ '(^|\.)bsky\.app$' THEN 'Bluesky'
    WHEN host = 'news.ycombinator.com' THEN 'Hacker News'
    WHEN host ~ '(^|\.)github\.com$' THEN 'GitHub'
    WHEN host ~ '(^|\.)(chatgpt\.com|chat\.openai\.com)$' THEN 'ChatGPT'
    WHEN host ~ '(^|\.)claude\.ai$' THEN 'Claude'
    WHEN host ~ '(^|\.)perplexity\.ai$' THEN 'Perplexity'
    ELSE host
  END
$$;
