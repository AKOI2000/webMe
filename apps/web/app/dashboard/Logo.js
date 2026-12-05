/** The mark: a day-column of visits with one person in it (product-md/design/instrument-quiet.md). */
export default function Logo({ className }) {
  return (
    <svg className={className} viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
      <rect x="1.5" y="1.5" width="21" height="21" rx="5" fill="none" stroke="currentColor" strokeWidth="1.5" />
      <path d="M8 7v3M8 14v3M12 9v6M16 6v2M16 12v6" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" opacity="0.55" />
      <path d="M12 5.5v0.5" stroke="var(--accent)" strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  );
}
