-- Monthly event allowance per workspace, the counter behind it, and the
-- rejection reason for events past it.
ALTER TYPE "RejectionReason" ADD VALUE 'over_limit';

ALTER TABLE "workspace" ADD COLUMN "monthlyEventLimit" INTEGER NOT NULL DEFAULT 100000;

CREATE TABLE "usage_monthly" (
    "workspaceId" TEXT NOT NULL,
    "month" DATE NOT NULL,
    "events" INTEGER NOT NULL,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "usage_monthly_pkey" PRIMARY KEY ("workspaceId","month")
);

ALTER TABLE "usage_monthly" ADD CONSTRAINT "usage_monthly_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Count this month's events already stored, so the meter starts right.
INSERT INTO "usage_monthly" ("workspaceId", "month", "events")
SELECT w."workspaceId", date_trunc('month', now() AT TIME ZONE 'UTC')::date, count(*)::int
FROM "event" e JOIN "website" w ON w.id = e."websiteId"
WHERE e."receivedAt" >= date_trunc('month', now() AT TIME ZONE 'UTC') AT TIME ZONE 'UTC'
GROUP BY 1;
