import { CircleAlert, TriangleAlert } from "lucide-react";
import { requireSession } from "@/lib/session";
import { getUsageForUser } from "@/lib/usage";
import styles from "./shell.module.scss";

/** Under the top bar on every signed-in page, from 80% of a workspace's monthly events. */
export default async function UsageBanner() {
  const { user } = await requireSession();
  const flagged = (await getUsageForUser(user.id)).filter((u) => u.level !== "ok");
  if (!flagged.length) return null;
  return (
    <div className={styles.usageBanners}>
      {flagged.map((u) => (
        <p key={u.id} className={styles.usageBanner} data-level={u.level === "paused" ? "reached" : u.level} role={u.level === "warn" ? "status" : "alert"}>
          {u.level === "warn" ? <TriangleAlert aria-hidden="true" /> : <CircleAlert aria-hidden="true" />}
          <span>
            {u.level === "paused"
              ? `Event collection for ${u.name} is paused, so new visits aren't recorded. Contact whosLooking support.`
              : u.level === "reached"
              ? `${u.name} reached its ${u.limit.toLocaleString("en-US")} events for ${u.month}. New visits aren't recorded until ${u.resetsOn}.`
              : `${u.name} has used ${Math.floor(u.share * 100)}% of its ${u.limit.toLocaleString("en-US")} events for ${u.month}. Past the limit, new visits aren't recorded until ${u.resetsOn}.`}
          </span>
        </p>
      ))}
    </div>
  );
}
