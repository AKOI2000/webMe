-- Free plan: 50,000 events a month per workspace (was 100,000), to fit the free
-- Cloudflare Queues and Neon allowances. Workspaces still on the old default move
-- down; any raised by hand keep their limit.
ALTER TABLE "workspace" ALTER COLUMN "monthlyEventLimit" SET DEFAULT 50000;
UPDATE "workspace" SET "monthlyEventLimit" = 50000 WHERE "monthlyEventLimit" = 100000;
