// Install snippet inputs, shared by the Install page and the "waiting for your first visit" state.

/** Where the tracking script is served: the ingestion Worker (INGEST_URL in .env). */
export function ingestUrl() {
  return (process.env.INGEST_URL || "http://localhost:8787").replace(/\/+$/, "");
}

/** { production: "pk_live_…", development: "pk_test_…" } from a website's environments. */
export function keysByKind(environments) {
  return Object.fromEntries(environments.map((env) => [env.kind, env.siteKeys[0]?.key]).filter(([, key]) => key));
}

/** The dashboard's public URL (the stats API lives under it at /api/v1). */
export function appUrl() {
  return (process.env.BETTER_AUTH_URL || "http://localhost:3000").replace(/\/+$/, "");
}
