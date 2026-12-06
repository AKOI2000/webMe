# whosLooking tracking script

Counts page views (single-page-app route changes included) and custom events.
No cookies, no visitor data stored in the browser: the server derives an
anonymous visitor ID that changes daily. About 2 KB gzipped; the optional
consent banner is a separate 2.2 KB, loaded only by sites that use it.

## Script tag

```html
<script defer src="https://<ingest-host>/t.js" data-key="pk_live_…"></script>
```

| Attribute | Default | Meaning |
|---|---|---|
| `data-key` | required | The website's site key. Use the `pk_test_` key on localhost and preview builds. |
| `data-debug` | off | Log every event and the server's answer in the console. Debug events stay out of reports. |
| `data-auto="false"` | on | Don't send page views automatically; call `whosLooking.pageview()` yourself. |
| `data-consent="banner"` | off | Show the built-in consent banner and send nothing until the visitor chooses Allow. See below. |
| `data-consent="required"` | off | Send nothing until your own code calls `whosLooking.consent(true)`. |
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

## Consent banner

```html
<script defer src="https://<ingest-host>/t.js" data-key="pk_live_…" data-consent="banner"></script>
```

A small card in a corner asks once, with "No thanks" and "Allow" side by side at
the same size. The answer is kept in `localStorage.whoslooking_consent`
(`"granted"` or `"denied"`, nothing else), so visitors aren't asked again.
Visitors with Do Not Track or Global Privacy Control on are never asked and
never counted. The banner is rendered in a shadow root (your CSS can't break
it), borrows your site's font, and follows the visitor's light/dark mode.

| Attribute | Default |
|---|---|
| `data-consent-title` | Count your visit? |
| `data-consent-text` | This site uses privacy-friendly analytics to see which pages are useful. No cookies, nothing that identifies you. |
| `data-consent-accept` / `data-consent-decline` | Allow / No thanks |
| `data-consent-policy` | none; a URL (`https://…` or `/…`) adds a "Privacy policy" link |
| `data-consent-position` | `bottom-right`; or `bottom-left`, `bottom` |
| `data-consent-theme` | `auto`; or `light`, `dark` |
| `data-consent-accent` / `data-consent-accent-text` | the Allow button's colour and its text colour |

Let visitors change their mind from a "Privacy settings" link:

```js
whosLooking.showConsent();
```

`whosLooking.blocked()` says why nothing is being sent: `""` (sending),
`"waiting for consent"`, `"consent denied"`, `"Do Not Track is on"`, …

## npm

```js
import { init, track } from "@whoslooking/sdk";

init({ key: "pk_live_…", endpoint: "https://<ingest-host>/e" });
track("signup", { plan: "pro" });
```

Safe to import during server rendering (no-op without `window`).

With the consent banner (loaded on demand by your bundler, so it isn't shipped otherwise):

```js
import { init, showConsent } from "@whoslooking/sdk";

init({
  key: "pk_live_…",
  endpoint: "https://<ingest-host>/e",
  consent: "banner",
  consentBanner: { title: "Help us improve", policyUrl: "/privacy", accent: "#0a7cff" },
});
// later, from a "Privacy settings" link:
showConsent();
```

## Excluding your own visits

In the browser console on your site: `localStorage.whoslooking_ignore = "true"`.

## Development

- `npm run build -w @whoslooking/sdk` builds `dist/t.js` and `dist/consent.js`, and the copies the Worker serves (runs automatically before `npm run dev -w ingest` and deploy).
- `npm test -w @whoslooking/sdk` runs the unit tests.
