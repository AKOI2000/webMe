import { PrismaNeon } from "@prisma/adapter-neon";
import { PrismaClient } from "../generated/prisma/client.ts";

/**
 * Shared Prisma client for the dashboard (apps/web) and scripts.
 * Uses Neon's serverless driver through Prisma's driver adapter.
 *
 * The client is created lazily on first use, so importing this module
 * never needs DATABASE_URL (e.g. during `next build`). In development
 * one client is reused across hot reloads.
 */
const globalForPrisma = globalThis;

/** @returns {PrismaClient} */
export function getPrisma() {
  if (globalForPrisma.__prisma) return globalForPrisma.__prisma;

  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("DATABASE_URL is not set. Add it to the root .env file.");
  }
  const client = new PrismaClient({
    adapter: new PrismaNeon({ connectionString }),
    // Prisma's defaults (2s to start, 5s to finish) are too tight for a
    // serverless Postgres that may be waking up or far away; sign-up and
    // website creation both run in transactions.
    transactionOptions: { maxWait: 10_000, timeout: 20_000 },
  });
  if (process.env.NODE_ENV !== "production") {
    globalForPrisma.__prisma = client;
  }
  return client;
}

/**
 * Convenience export: `prisma.website.findMany()` etc.
 * Forwards to the lazily created client.
 * @type {PrismaClient}
 */
export const prisma = new Proxy(/** @type {PrismaClient} */ ({}), {
  get(_target, prop) {
    const client = getPrisma();
    const value = Reflect.get(client, prop, client);
    return typeof value === "function" ? value.bind(client) : value;
  },
});
