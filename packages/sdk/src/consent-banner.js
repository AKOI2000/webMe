// The consent banner: a small card in a corner of the page that asks once,
// remembers the answer (via tracker.consent), and gets out of the way.
//
// Rendered in a shadow root, so the site's CSS can't break it and its CSS
// can't leak into the site. It borrows the site's font. Declining is as easy
// as accepting: same size, side by side. Text comes from the site owner and is
// set with textContent, never as HTML.

/**
 * @typedef {{
 *   title?: string, text?: string, accept?: string, decline?: string,
 *   policyUrl?: string, policyLabel?: string,
 *   position?: "bottom-right" | "bottom-left" | "bottom",
 *   accent?: string, accentText?: string,
 *   theme?: "auto" | "light" | "dark",
 * }} BannerOptions
 */

const ID = "whoslooking-consent";

const CSS = `
:host { all: initial; }
.card {
  --bg: #fff; --fg: #1d1d1f; --muted: #5d5d66; --line: rgba(0,0,0,.1);
  --accent: #1d1d1f; --accent-fg: #fff; --shadow: 0 12px 32px -12px rgba(0,0,0,.28), 0 2px 6px -2px rgba(0,0,0,.08);
  position: fixed; z-index: 2147483000; bottom: 16px; right: 16px;
  box-sizing: border-box; width: min(360px, calc(100vw - 32px)); padding: 16px;
  border: 1px solid var(--line); border-radius: 14px;
  background: var(--bg); color: var(--fg); box-shadow: var(--shadow);
  font: 14px/1.5 var(--font, system-ui, -apple-system, "Segoe UI", sans-serif);
  -webkit-font-smoothing: antialiased;
  opacity: 0; transform: translateY(8px);
  transition: opacity 220ms cubic-bezier(.23,1,.32,1), transform 220ms cubic-bezier(.23,1,.32,1);
}
.card[data-theme="dark"] {
  --bg: #1c1c1f; --fg: #f2f2f3; --muted: #a8a8b0; --line: rgba(255,255,255,.12);
  --accent: #f2f2f3; --accent-fg: #1c1c1f; --shadow: 0 12px 32px -12px rgba(0,0,0,.7);
}
.card[data-position="bottom-left"] { right: auto; left: 16px; }
.card[data-position="bottom"] { right: auto; left: 50%; width: min(560px, calc(100vw - 32px)); transform: translate(-50%, 8px); }
.card.open { opacity: 1; transform: none; }
.card[data-position="bottom"].open { transform: translate(-50%, 0); }
.card.closing { opacity: 0; transform: translateY(6px); transition-duration: 160ms; }
.card[data-position="bottom"].closing { transform: translate(-50%, 6px); }
h2 { margin: 0 0 4px; font: inherit; font-size: 15px; font-weight: 600; letter-spacing: -.01em; }
p { margin: 0; color: var(--muted); }
a { color: var(--fg); text-underline-offset: 2px; }
a:focus-visible, button:focus-visible { outline: 2px solid var(--fg); outline-offset: 2px; }
.actions { display: flex; gap: 8px; margin-top: 14px; }
button {
  flex: 1; min-height: 38px; padding: 0 14px; border-radius: 9px;
  font: inherit; font-weight: 600; cursor: pointer;
  transition: transform 140ms cubic-bezier(.23,1,.32,1), background-color 140ms ease, border-color 140ms ease;
}
button:active { transform: scale(.97); }
.decline { border: 1px solid var(--line); background: transparent; color: var(--fg); }
.accept { border: 1px solid var(--accent); background: var(--accent); color: var(--accent-fg); }
@media (hover: hover) and (pointer: fine) {
  .decline:hover { border-color: var(--muted); }
  .accept:hover { filter: brightness(1.08); }
}
@media (pointer: coarse) { button { min-height: 44px; } }
@media (max-width: 480px) {
  .card, .card[data-position] { left: 12px; right: 12px; bottom: 12px; width: auto; transform: translateY(8px); }
  .card.open, .card[data-position].open { transform: none; }
}
@media (prefers-reduced-motion: reduce) {
  .card, .card[data-position], .card.closing { transform: none !important; transition: opacity 120ms linear; }
}
`;

/**
 * Show the banner (once per page; calling again brings focus back to it).
 * @param {{ consent: (granted: boolean) => void }} tracker
 * @param {BannerOptions} [options]
 */
export function showConsentBanner(tracker, options = {}, win = window) {
  const doc = win.document;
  if (!doc.body) {
    doc.addEventListener("DOMContentLoaded", () => showConsentBanner(tracker, options, win), { once: true });
    return;
  }
  const existing = doc.getElementById(ID);
  if (existing) {
    existing.shadowRoot?.querySelector(".accept")?.focus();
    return;
  }

  const host = doc.createElement("div");
  host.id = ID;
  // Borrow the site's font so the banner looks like part of it.
  host.style.setProperty("--font", win.getComputedStyle(doc.body).fontFamily);
  const root = host.attachShadow({ mode: "open" });
  const el = (tag, props = {}, parent) => {
    const node = doc.createElement(tag);
    for (const [k, v] of Object.entries(props)) {
      if (k === "text") node.textContent = v;
      else node.setAttribute(k, v);
    }
    if (parent) parent.appendChild(node);
    return node;
  };

  el("style", { text: CSS }, root);
  const dark = options.theme === "dark" || (options.theme !== "light" && win.matchMedia?.("(prefers-color-scheme: dark)").matches);
  const card = el(
    "section",
    {
      class: "card",
      role: "dialog",
      "aria-modal": "false",
      "aria-labelledby": "wl-title",
      "aria-describedby": "wl-text",
      "data-theme": dark ? "dark" : "light",
      "data-position": ["bottom-left", "bottom"].includes(options.position) ? options.position : "bottom-right",
    },
    root
  );
  if (options.accent) {
    card.style.setProperty("--accent", options.accent);
    card.style.setProperty("--accent-fg", options.accentText || "#fff");
  }

  el("h2", { id: "wl-title", text: options.title || "Count your visit?" }, card);
  const text = el(
    "p",
    { id: "wl-text", text: options.text || "This site uses privacy-friendly analytics to see which pages are useful. No cookies, nothing that identifies you. " },
    card
  );
  if (options.policyUrl && /^(https?:\/\/|\/)/.test(options.policyUrl)) {
    el("a", { href: options.policyUrl, target: "_blank", rel: "noopener", text: options.policyLabel || "Privacy policy" }, text);
  }
  const actions = el("div", { class: "actions" }, card);
  const decline = el("button", { type: "button", class: "decline", text: options.decline || "No thanks" }, actions);
  const accept = el("button", { type: "button", class: "accept", text: options.accept || "Allow" }, actions);

  function answer(granted) {
    tracker.consent(granted);
    card.classList.add("closing");
    card.classList.remove("open");
    const remove = () => host.remove();
    card.addEventListener("transitionend", remove, { once: true });
    win.setTimeout(remove, 400); // in case no transition runs
  }
  accept.addEventListener("click", () => answer(true));
  decline.addEventListener("click", () => answer(false));

  doc.body.appendChild(host);
  // Next frame, so the entrance transition runs.
  win.requestAnimationFrame(() => win.requestAnimationFrame(() => card.classList.add("open")));
}
