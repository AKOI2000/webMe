// Usage: npm run db:check   (verifies DATABASE_URL reaches Neon)
import { fileURLToPath } from "node:url";
import { config as loadEnv } from "dotenv";

loadEnv({ path: fileURLToPath(new URL("../../../.env", import.meta.url)), quiet: true });

const { prisma } = await import("../src/index.js");

try {
  const [row] = await prisma.$queryRaw`SELECT version() AS version, now() AS now`;
  console.log("✔ Connected to Postgres");
  console.log("  " + String(row.version).split(",")[0]);
} catch (error) {
  console.error("✖ Could not connect:", error.message);
  process.exitCode = 1;
} finally {
  await prisma.$disconnect();
}
