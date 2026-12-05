import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import nextEnv from "@next/env";
import { parse } from "dotenv";

// Next only reads .env files inside apps/web. Our shared .env lives at the
// monorepo root, so load it here. Values already set in the real environment
// (e.g. on the hosting platform) always win.
try {
  const rootEnv = parse(readFileSync(new URL("../../.env", import.meta.url)));
  const missing = Object.fromEntries(
    Object.entries(rootEnv).filter(([key]) => process.env[key] === undefined)
  );
  Object.assign(process.env, missing);
  // Keep them across Next's internal env resets (build workers, dev reloads).
  nextEnv.updateInitialEnv(missing);
} catch (error) {
  if (error.code !== "ENOENT") throw error;
}

/** @type {import('next').NextConfig} */
const nextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  reactCompiler: true,
};

export default nextConfig;
