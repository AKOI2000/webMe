-- One entry per domain per workspace. The unique index's leading column also
-- serves workspaceId lookups, so the old single-column index is dropped.
DROP INDEX "website_workspaceId_idx";

-- CreateIndex
CREATE UNIQUE INDEX "website_workspaceId_domain_key" ON "website"("workspaceId", "domain");
