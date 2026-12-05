# whosLooking tracking script

Counts page views (single-page-app route changes included) and custom events.
No cookies, nothing stored in the browser: the server derives an anonymous
visitor ID that changes daily. About 1.9 KB gzipped.

## Script tag

```html
<script defer src="https://<ingest-host>/t.js" data-key="pk_live_…"></script>
```

| Attribute | Default | Meaning |
|---|---|---|
| `data-key` | required | The website's site key. Use the `pk_test_` key on localhost and preview builds. |
| `data-debug` | off | Log every event and the server's answer in the console. Debug events stay out of reports. |
| `data-auto="false"` | on | Don't send page views automatically; call `whosLooking.pageview()` yourself. |
| `data-consent="required"` | off | Send nothing until `whosLooking.consent(true)`. |
| `data-dnt="false"` | respected | Send even when Do Not Track or Global Privacy Control is on. |
| `data-api` | `/e` next to the script | Ingestion endpoint override. |

```js
whosLooking.track("signup", { plan: "pro" }); // up to 30 props: string, number or boolean
whosLooking.identify("user_42");               // identified mode only (turn it on in settings)
```

Calls made before the script loads can wait in a queue:

```html
<script>window.whosLooking = { q: [] }; whosLooking.q.push(["track", ["signup", { plan: "pro" }]]);</script>
```

## npm

```js
import { init, track } from "@whoslooking/sdk";

init({ key: "pk_live_…", endpoint: "https://<ingest-host>/e" });
track("signup", { plan: "pro" });
```

Safe to import during server rendering (no-op without `window`).

## Excluding your own visits

In the browser console on your site: `localStorage.whoslooking_ignore = "true"`.

## Development

- `npm run build -w @whoslooking/sdk` builds `dist/t.js` and the copy the Worker serves (runs automatically before `npm run dev -w ingest` and deploy).
- `npm test -w @whoslooking/sdk` runs the unit tests.
