-- Which usage email (80% or 100% of the monthly limit) was last sent for a workspace-month.
ALTER TABLE "usage_monthly" ADD COLUMN "notifiedLevel" SMALLINT NOT NULL DEFAULT 0;
