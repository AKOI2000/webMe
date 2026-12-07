# Stats API

Read a website's reports from your own app: the same numbers as the dashboard.

- **Base URL:** `https://<dashboard>/api/v1`, every endpoint a `GET`.
- **Auth:** `Authorization: Bearer sk_…`. Create keys on the website's **API** page. A key reads one website (it picks the website; no id in the URL), is shown once, and can be revoked at any time. Only a SHA-256 hash is stored.
- **Servers only.** Requests from browsers (anything sending `Origin` or `Sec-Fetch-Site`) get `403 browser_not_allowed`, so a key can't end up in page source. Call it from a server component, route handler or backend, and send your page the numbers.
- **Rate limit:** 120 requests a minute per key. Every answer has `X-RateLimit-Limit`, `X-RateLimit-Remaining` and `X-RateLimit-Reset` (Unix seconds); past the limit, `429 rate_limited` with `Retry-After`.
- **Freshness:** stats, timeseries and breakdowns come from the rollups, rebuilt within 10 minutes of new events arriving; `updatedAt` says when the last rebuild ran (with no new events since, the numbers are current however old it is). Realtime and events read raw events and are live.

## Parameters

| Name | Values | Where |
|---|---|---|
| `range` | `today`, `yesterday`, `7d` (default), `30d`, in the website's timezone | all but realtime |
| `from`, `to` | `YYYY-MM-DD`, both inclusive, up to 366 days; not with `range` | all but realtime |
| `env` | `production` (default), `development` | all |
| `limit` | 1–100, default 10 | breakdown, realtime |
| `interval` | `hour` (up to 31 days) or `day`; default hour for 1–2 days, else day | timeseries |

Unknown parameters are refused (`400`), so a typo never silently falls back to a default.

## Endpoints

Every answer starts with what was asked:

```json
{
  "website": { "id": "…", "domain": "example.com", "timezone": "Africa/Lagos" },
  "environment": "production",
  "range": { "preset": "7d", "from": "2026-11-30", "to": "2026-12-06", "timezone": "Africa/Lagos" }
}
```

### `GET /stats`

```json
"results": { "visitors": 1204, "visits": 1530, "pageviews": 4210, "bounceRate": 0.4182, "visitDuration": 74 },
"previous": { "from": "2026-11-23T00:00:00.000Z", "to": "2026-11-30T00:00:00.000Z", "results": { … } },
"updatedAt": "2026-12-06T14:30:02.118Z"
```

`bounceRate` is a fraction, `visitDuration` is in seconds; both are `null` with no visits. `previous` is the period before, of the same length (a range running to now is compared with the same elapsed time). Definitions: [how-we-count.md](./how-we-count.md).

### `GET /timeseries`

```json
"interval": "day",
"results": [{ "date": "2026-12-06", "visitors": 120, "visits": 150, "pageviews": 410, "bounceRate": 0.4, "visitDuration": 70, "partial": true }]
```

Hourly dates look like `2026-12-06T14:00`, local to the website. Every bucket is listed, zeros included. `partial` marks the current hour or day.

### `GET /breakdown/<dimension>`

`pages`, `entry-pages`, `exit-pages`, `sources`, `utm-mediums`, `utm-campaigns`, `countries`, `devices`, `browsers`, `operating-systems`, `events`.

```json
"dimension": "pages", "metric": "pageviews",
"results": [{ "value": "/pricing", "pageviews": 683 }]
```

Ranked by `pageviews` (pages), `visits` (entry/exit pages), `count` (events) or `visitors` (the rest). `value: null` means unknown or none.

### `GET /realtime`

```json
"visitors": 4, "pages": [{ "path": "/", "pageviews": 9 }]
```

Visitors in the last 5 minutes; pages viewed in the last 30.

### `GET /events`

```json
"results": [{ "name": "signup", "count": 42, "visitors": 40 }]
```

### `GET /events/<name>/properties`

```json
"event": "signup", "count": 42,
"properties": [{ "key": "plan", "count": 40, "values": [{ "value": "pro", "count": 25 }, { "value": "(not set)", "count": 2 }], "others": 0 }]
```

Top 10 values per property; `others` counts values that didn't fit.

## Errors

`{ "error": "<code>", "message": "…" }`. The message says what to fix.

| Status | Codes |
|---|---|
| 400 | `invalid_parameter` |
| 401 | `missing_key`, `wrong_key_type` (a `pk_` site key), `invalid_key`, `revoked_key` |
| 403 | `browser_not_allowed` |
| 404 | `unknown_dimension` |
| 429 | `rate_limited` |
| 500 | `internal_error` |
