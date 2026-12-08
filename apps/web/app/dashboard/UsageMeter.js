import DocLink from "./DocLink";
import styles from "./dashboard.module.scss";

/**
 * This month's events against the allowance, per workspace.
 * @param {{ usage: Awaited<ReturnType<typeof import("@/lib/usage").getUsageForUser>> }} props
 */
export default function UsageMeter({ usage }) {
  const many = usage.length > 1;
  return (
    <section className={styles.usage} aria-labelledby="usage-heading">
      <h2 id="usage-heading" className={styles.srOnly}>Usage this month</h2>
      {usage.map((u) => {
        const percent = Math.min(100, u.share * 100);
        return (
          <div key={u.id} className={styles.usageRow} data-level={u.level}>
            <p className={styles.usageText}>
              {many && <span className={styles.usageName}>{u.name}: </span>}
              {u.level === "paused" ? (
                <>Event collection paused</>
              ) : (
                <>
                  <span className={styles.figure}>{u.events.toLocaleString("en-US")}</span> of{" "}
                  <span className={styles.figure}>{u.limit.toLocaleString("en-US")}</span> events in {u.month}
                  <span className={styles.usageReset}>Resets {u.resetsOn}</span>
                </>
              )}
            </p>
            <div
              className={styles.meter}
              role="meter"
              aria-label={`${many ? `${u.name}: ` : ""}events used in ${u.month}`}
              aria-valuemin={0}
              aria-valuemax={u.limit}
              aria-valuenow={Math.min(u.events, u.limit)}
              aria-valuetext={u.level === "paused" ? "Paused" : `${Math.floor(u.share * 100)}% used`}
            >
              <span style={{ width: `${u.level === "paused" ? 100 : percent}%` }} />
            </div>
          </div>
        );
      })}
      <DocLink href="/docs/limits">About the free plan and its limits</DocLink>
    </section>
  );
}
