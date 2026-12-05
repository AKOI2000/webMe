import { fileURLToPath } from "node:url";
import { config as loadEnv } from "dotenv";
import { defineConfig } from "prisma/config";

// The .env file lives at the repo root, shared by all apps and packages.
loadEnv({ path: fileURLToPath(new URL("../../.env", import.meta.url)), quiet: true });

/**
 * Migrations should use a direct (non-pooled) connection. Use DIRECT_URL if set,
 * otherwise derive it from Neon's pooled URL by dropping "-pooler" from the host.
 */
function migrationUrl() {
  if (process.env.DIRECT_URL) return process.env.DIRECT_URL;
  const pooled = process.env.DATABASE_URL;
  return pooled?.replace(/-pooler(?=\.)/, "");
}

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
  },
  datasource: {
    url: migrationUrl(),
  },
});
