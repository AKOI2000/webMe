-- CreateEnum
CREATE TYPE "EventType" AS ENUM ('pageview', 'custom');

-- CreateEnum
CREATE TYPE "DeviceType" AS ENUM ('mobile', 'tablet', 'desktop', 'unknown');

-- CreateTable
CREATE TABLE "event" (
    "id" BIGSERIAL NOT NULL,
    "websiteId" TEXT NOT NULL,
    "environment" "EnvironmentKind" NOT NULL,
    "receivedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "clientAt" TIMESTAMPTZ(3),
    "type" "EventType" NOT NULL,
    "name" TEXT,
    "hostname" TEXT NOT NULL,
    "path" TEXT NOT NULL,
    "query" TEXT,
    "title" TEXT,
    "referrerHost" TEXT,
    "utmSource" TEXT,
    "utmMedium" TEXT,
    "utmCampaign" TEXT,
    "utmContent" TEXT,
    "utmTerm" TEXT,
    "ref" TEXT,
    "visitorId" TEXT NOT NULL,
    "country" CHAR(2),
    "browser" TEXT,
    "browserVersion" TEXT,
    "os" TEXT,
    "osVersion" TEXT,
    "deviceType" "DeviceType" NOT NULL DEFAULT 'unknown',
    "screenWidth" INTEGER,
    "props" JSONB,
    "debug" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "event_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "daily_salt" (
    "day" DATE NOT NULL,
    "salt" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "daily_salt_pkey" PRIMARY KEY ("day")
);

-- CreateIndex
CREATE INDEX "event_websiteId_environment_receivedAt_idx" ON "event"("websiteId", "environment", "receivedAt");

-- CreateIndex
CREATE INDEX "event_receivedAt_idx" ON "event"("receivedAt");

-- AddForeignKey
ALTER TABLE "event" ADD CONSTRAINT "event_websiteId_fkey" FOREIGN KEY ("websiteId") REFERENCES "website"("id") ON DELETE CASCADE ON UPDATE CASCADE;
