-- Phase 6: events the Worker turned away, for the Debug page.

-- CreateEnum
CREATE TYPE "RejectionReason" AS ENUM ('invalid_event', 'domain_not_allowed', 'revoked_key', 'bot');

-- CreateTable
CREATE TABLE "ingest_rejection" (
    "websiteId" TEXT NOT NULL,
    "environment" "EnvironmentKind" NOT NULL,
    "hour" TIMESTAMPTZ(3) NOT NULL,
    "reason" "RejectionReason" NOT NULL,
    "detail" TEXT NOT NULL,
    "count" INTEGER NOT NULL,
    "lastAt" TIMESTAMPTZ(3) NOT NULL,
    "message" TEXT NOT NULL,

    CONSTRAINT "ingest_rejection_pkey" PRIMARY KEY ("websiteId","environment","hour","reason","detail")
);

-- CreateIndex
CREATE INDEX "ingest_rejection_hour_idx" ON "ingest_rejection"("hour");

-- AddForeignKey
ALTER TABLE "ingest_rejection" ADD CONSTRAINT "ingest_rejection_websiteId_fkey" FOREIGN KEY ("websiteId") REFERENCES "website"("id") ON DELETE CASCADE ON UPDATE CASCADE;

