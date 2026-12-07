import { Suspense } from "react";
import { ExternalLink } from "lucide-react";
import { requireAdmin, getAdminOverview, FREE_TIER } from "@/lib/admin";
import AdminHeader from "./AdminHeader";
import styles from "./admin.module.scss";

export const metadata = { title: "Admin" };

const n = (v) => Number(v).toLocaleString("en-US");
const REJECTION_LABELS = {
  invalid_event: "Invalid event",
  domain_not_allowed: "Domain not allowed",
  revoked_key: "Revoked key",
  bot: "Filtered as a bot",
  rate_limited: "Rate limited",
  over_limit: "Monthly limit reached",
};

export default function AdminPage() {
  return (
    <main className={styles.page}>
      <AdminHeader current="overview" lead="Who's using whosLooking, how much, and how close the platform is to its free-tier limits." />
      <Suspense fallback={<p className={styles.empty} aria-busy="true">Loading…</p>}>
        <Overview />
      </Suspense>
    </main>
  );
}

function Capacity({ name, used, budget, figure }) {
  const share = budget ? used / budget : 0;
  return (
    <div className={styles.capacityRow}>
      <span className={styles.capacityName}>{name}</span>
      <div
        className={styles.meter}
        data-level={share >= 1 ? "reached" : undefined}
        role="meter"
        aria-label={name}
        aria-valuemin={0}
        aria-valuemax={budget}
        aria-valuenow={Math.min(used, budget)}
        aria-valuetext={`${Math.floor(share * 100)}% used`}
      >
        <span style={{ width: `${Math.min(100, share * 100)}%` }} />
      </div>
      <span className={styles.capacityFigure}>{figure}</span>
    </div>
  );
}

async function Overview() {
  await requireAdmin();
  const o = await getAdminOverview();
  const mb = (bytes) => `${(bytes / 1024 ** 2).toFixed(0)} MB`;
  const tiles = [
    { label: "Users", value: n(o.users), note: `${n(o.newUsers)} new this week, ${n(o.confirmedUsers)} confirmed` },
    { label: "Workspaces", value: n(o.workspaces) },
    { label: "Websites", value: n(o.websites), note: `${n(o.activeWebsites)} received events this week` },
    { label: "Events this month", value: n(o.monthEvents), note: `${n(o.todayEvents)} today (UTC)` },
  ];

  return (
    <>
      <section className={styles.tiles} aria-label="Totals">
        {tiles.map((t) => (
          <div key={t.label} className={styles.tile}>
            <span className={styles.tileLabel}>{t.label}</span>
            <span className={styles.tileValue}>{t.value}</span>
            {t.note && <span className={styles.tileNote}>{t.note}</span>}
          </div>
        ))}
      </section>

      <section className={styles.block} aria-labelledby="capacity-heading">
        <h2 id="capacity-heading" className={styles.sectionTitle}>Free-tier capacity</h2>
        <div className={styles.capacity}>
          <Capacity
            name="Events today (queue)"
            used={o.todayEvents}
            budget={FREE_TIER.requestsPerDay}
            figure={`${n(o.todayEvents)} of ~${n(FREE_TIER.requestsPerDay)}`}
          />
          <Capacity
            name="Events this month"
            used={o.monthEvents}
            budget={FREE_TIER.eventsPerMonth}
            figure={`${n(o.monthEvents)} of ~${n(FREE_TIER.eventsPerMonth)}`}
          />
          <Capacity name="Database storage" used={o.dbBytes} budget={FREE_TIER.storageBytes} figure={`${mb(o.dbBytes)} of 1,024 MB`} />
        </div>
        <p className={styles.tileNote}>
          Cloudflare&apos;s free queue allows ~3,300 tracking requests a day; events are counted here as one request each, so this
          is an upper bound. Compute hours and queue operations are only on the providers&apos; own pages:
        </p>
        <div className={styles.links}>
          <a href="https://dash.cloudflare.com/?to=/:account/workers/queues" target="_blank" rel="noreferrer">
            Cloudflare Queues usage <ExternalLink aria-hidden="true" />
          </a>
          <a href="https://console.neon.tech/" target="_blank" rel="noreferrer">
            Neon usage <ExternalLink aria-hidden="true" />
          </a>
        </div>
      </section>

      <section className={styles.block} aria-labelledby="rejected-heading">
        <h2 id="rejected-heading" className={styles.sectionTitle}>Turned away in the last 24 hours</h2>
        {o.rejected.length === 0 ? (
          <p className={styles.empty}>Nothing turned away.</p>
        ) : (
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th scope="col">Reason</th>
                  <th scope="col" className={styles.num}>Events</th>
                </tr>
              </thead>
              <tbody>
                {o.rejected.map((r) => (
                  <tr key={r.reason}>
                    <td>{REJECTION_LABELS[r.reason] ?? r.reason}</td>
                    <td className={styles.num}>{n(r.count)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}
