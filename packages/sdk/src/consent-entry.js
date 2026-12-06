// Script-tag bundle for the consent banner, served by the Worker at /consent.js.
// t.js loads it (once) when data-consent="banner" and the visitor hasn't
// answered, or when the site calls whosLooking.showConsent(). On load it takes
// over showConsent, reads the data-consent-* attributes and shows the banner.
import { showConsentBanner } from "./consent-banner.js";

const tracker = window.whosLooking;
const tag = document.querySelector('script[data-consent="banner"]');
if (tracker && tracker.consent && tag) {
  const data = tag.dataset;
  tracker.showConsent = () =>
    showConsentBanner(tracker, {
      title: data.consentTitle,
      text: data.consentText,
      accept: data.consentAccept,
      decline: data.consentDecline,
      policyUrl: data.consentPolicy,
      position: data.consentPosition,
      accent: data.consentAccent,
      accentText: data.consentAccentText,
      theme: data.consentTheme,
    });
  tracker.showConsent();
}
