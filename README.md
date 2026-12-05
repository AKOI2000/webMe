# whosLooking

Developer-first, privacy-friendly website analytics. Know who visits, without knowing who they are: no cookies by default, IP addresses never stored, visitor IDs that reset daily.

## Layout

| Path | What it is |
|---|---|
| `apps/web` | Dashboard (Next.js): sign-in, websites, site keys, install guide, settings |
| `apps/ingest` | Ingestion Worker (Cloudflare): `POST /e`, serves the tracking script at `/t.js` |
| `packages/sdk` | `@whoslooking/sdk`: the tracking script (script tag + npm) |
| `packages/schema` | `@whoslooking/schema`: shared Zod schemas (events, websites) |
| `packages/db` | `@whoslooking/db`: Prisma schema and client (Neon Postgres) |
| `docs/how-we-count.md` | Definition of every metric |
| `product-md/` | Spec, step checklist, progress log, design direction |

## Commands

```bash
npm install
npm run dev                 # dashboard on http://localhost:3000
npm run dev -w ingest       # Worker on http://localhost:8787 (builds the script first)
npm test                    # all workspaces
npm run db:migrate -w @whoslooking/db
npm run rollup -w @whoslooking/db -- --from 2026-12-01 --to 2026-12-05
                            # rebuild sessions + hourly stats (no flags: last 26h, as the cron does)
npm run demo-data -w @whoslooking/db -- --website <id> [--remove]
                            # made-up visits in a website's Development environment, to try reports
```

Copy `.env.example` to `.env` at the repo root and fill it in. Never commit `.env`.
