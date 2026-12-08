import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import nextEnv from "@next/env";
import { parse } from "dotenv";
import createMDX from "@next/mdx";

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
  // Docs pages are written in MDX (app/docs/**/page.mdx).
  pageExtensions: ["js", "jsx", "md", "mdx"],
  cacheComponents: true,
  partialPrefetching: true,
  reactCompiler: true,
  // Lets any .scss file write `@use "mixin" as *;` instead of a relative path.
  sassOptions: {
    loadPaths: [fileURLToPath(new URL("./styles", import.meta.url))],
  },
};

// Plugins are named as strings so Turbopack can load them. remark-gfm adds
// tables; rehype-slug gives every heading an id, so the docs can link to it.
const withMDX = createMDX({
  options: {
    remarkPlugins: ["remark-gfm"],
    rehypePlugins: ["rehype-slug"],
  },
});

export default withMDX(nextConfig);
