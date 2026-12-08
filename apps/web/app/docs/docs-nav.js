// Every docs page, in reading order. The sidebar, the phone menu and the
// previous/next links all read this list, so a new page is added here once.

export const DOCS_NAV = [
  {
    title: "Getting started",
    pages: [
      { href: "/docs", title: "Introduction" },
      { href: "/docs/quick-start", title: "Quick start" },
    ],
  },
  {
    title: "Install",
    pages: [
      { href: "/docs/install", title: "Choose your setup" },
      { href: "/docs/install/html", title: "Plain HTML and site builders" },
      { href: "/docs/install/templates", title: "Server templates (EJS and others)" },
      { href: "/docs/install/react", title: "React (Vite, Create React App)" },
      { href: "/docs/install/nextjs", title: "Next.js" },
      { href: "/docs/install/npm", title: "npm package (Vue, Svelte, others)" },
      { href: "/docs/install/script-tag", title: "Script tag options" },
      { href: "/docs/install/keys", title: "Live and development keys" },
    ],
  },
  {
    title: "Track more",
    pages: [
      { href: "/docs/track/custom-events", title: "Custom events" },
      { href: "/docs/track/consent", title: "Asking for consent" },
      { href: "/docs/track/identified-mode", title: "Identified mode" },
      { href: "/docs/track/ignore-your-visits", title: "Ignoring your own visits" },
    ],
  },
  {
    title: "Reports",
    pages: [
      { href: "/docs/reports", title: "Reading your reports" },
      { href: "/docs/reports/how-we-count", title: "How we count" },
    ],
  },
  {
    title: "Fix problems",
    pages: [
      { href: "/docs/debug", title: "Debugging" },
      { href: "/docs/debug/troubleshooting", title: "Troubleshooting" },
    ],
  },
  {
    title: "Stats API",
    pages: [
      { href: "/docs/api", title: "Getting started with the API" },
      { href: "/docs/api/endpoints", title: "Endpoints" },
      { href: "/docs/api/errors", title: "Errors and rate limits" },
    ],
  },
  {
    title: "Account and data",
    pages: [
      { href: "/docs/privacy", title: "Privacy" },
      { href: "/docs/limits", title: "Free plan and limits" },
      { href: "/docs/data", title: "Keeping and deleting data" },
      { href: "/docs/account", title: "Your account" },
    ],
  },
];

export const DOCS_PAGES = DOCS_NAV.flatMap((group) => group.pages);
