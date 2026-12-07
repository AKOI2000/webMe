// Usage emails: tell a workspace's owners when it has used 80% of its monthly
// events, and again when it reaches the limit (new events are then refused,
// see limits.js). Runs with the 10-minute cron.
//
// Each email is claimed before it's sent (usage_monthly.notifiedLevel, in one
// UPDATE), so overlapping runs can't send it twice. If sending fails, the
// claim is undone and the next run tries again.
//
// Needs RESEND_API_KEY (and EMAIL_FROM, APP_URL). Without a key nothing is
// claimed, so the emails go out once it's set. EMAIL_TO_CONSOLE=true prints
// them instead of sending (local testing).

export const WARN_LEVEL = 80;
export const REACHED_LEVEL = 100;
const RESEND_URL = "https://api.resend.com/emails";
const DEFAULT_FROM = "whosLooking <onboarding@resend.dev>";

/**
 * Claim this month's due emails and return who to send them to: one row per
 * owner. A workspace at 100% that never got the 80% email only gets the 100% one.
 */
export const CLAIM_DUE_STATEMENT = `
WITH due AS (
  SELECT u."workspaceId", u.month, u.events, w."monthlyEventLimit" AS "limit", w.name,
         CASE WHEN u.events >= w."monthlyEventLimit" THEN ${REACHED_LEVEL} ELSE ${WARN_LEVEL} END AS level
  FROM usage_monthly u
  JOIN workspace w ON w.id = u."workspaceId"
  WHERE u.month = date_trunc('month', now() AT TIME ZONE 'UTC')::date
    AND w."monthlyEventLimit" > 0 -- 0: paused by an operator, not a usage matter
    AND u.events * 100 >= w."monthlyEventLimit" * ${WARN_LEVEL}
), claimed AS (
  UPDATE usage_monthly u SET "notifiedLevel" = d.level
  FROM due d
  WHERE u."workspaceId" = d."workspaceId" AND u.month = d.month AND u."notifiedLevel" < d.level
  RETURNING u."workspaceId", to_char(u.month, 'YYYY-MM-DD') AS month, d.events, d."limit", d.name, d.level
)
SELECT c.*, o.email, o.name AS "ownerName"
FROM claimed c
JOIN membership m ON m."workspaceId" = c."workspaceId" AND m.role = 'owner'
JOIN "user" o ON o.id = m."userId"`;

/** Undo a claim whose email couldn't be sent (back to the level below). */
export const UNCLAIM_STATEMENT = `UPDATE usage_monthly SET "notifiedLevel" = $3 WHERE "workspaceId" = $1 AND month = $2::date AND "notifiedLevel" = $4`;

const monthName = (isoDay) => new Date(`${isoDay}T00:00:00Z`).toLocaleDateString("en-GB", { month: "long", timeZone: "UTC" });
const nextMonthStart = (isoDay) => {
  const d = new Date(`${isoDay}T00:00:00Z`);
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1)).toLocaleDateString("en-GB", { day: "numeric", month: "long", timeZone: "UTC" });
};
const number = (n) => Number(n).toLocaleString("en-US");
const escape = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

/**
 * The email for one claimed row.
 * @param {{ name: string, events: number, limit: number, level: number, month: string, ownerName?: string }} row
 * @param {string} appUrl
 */
export function usageEmail(row, appUrl) {
  const month = monthName(row.month);
  const resets = nextMonthStart(row.month);
  const percent = Math.floor((Number(row.events) / Number(row.limit)) * 100);
  const reached = row.level >= REACHED_LEVEL;
  const subject = reached
    ? `${row.name} reached its event limit for ${month}`
    : `${row.name} has used ${percent}% of its events for ${month}`;
  const paragraphs = reached
    ? [
        `Hi ${row.ownerName || "there"}, ${row.name} has stored ${number(row.events)} of its ${number(row.limit)} events for ${month}.`,
        `New visits and events aren't recorded until ${resets}. Reports for what's already stored keep working.`,
      ]
    : [
        `Hi ${row.ownerName || "there"}, ${row.name} has stored ${number(row.events)} of its ${number(row.limit)} events for ${month} (${percent}%).`,
        `If it reaches the limit, new visits and events aren't recorded until ${resets}.`,
      ];
  const url = new URL("/dashboard", appUrl || "http://localhost:3000").toString();
  const text = [subject, "", ...paragraphs.flatMap((p) => [p, ""]), `Open your dashboard: ${url}`].join("\n");
  const html = `<!DOCTYPE html><html><body style="margin:0;padding:32px 16px;background:#f7f5f1;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;font-size:15px;line-height:1.55;color:#1f1b16">
<div style="max-width:520px;margin:0 auto;padding:32px;background:#ffffff;border:1px solid #e6e1d8;border-radius:12px">
<p style="margin:0 0 24px;font-weight:600">whosLooking</p>
<h1 style="margin:0 0 16px;font-size:20px;line-height:1.3">${escape(subject)}</h1>
${paragraphs.map((p) => `<p style="margin:0 0 16px">${escape(p)}</p>`).join("")}
<p style="margin:24px 0 0"><a href="${escape(url)}" style="display:inline-block;padding:12px 20px;border-radius:8px;background:#9a5b00;color:#ffffff;font-weight:600;text-decoration:none">Open your dashboard</a></p>
</div></body></html>`;
  return { to: row.email, subject, text, html };
}

/** True when the Worker can send (or print) emails. */
export function canEmail(env) {
  return Boolean(env.RESEND_API_KEY) || env.EMAIL_TO_CONSOLE === "true";
}

async function send(env, message) {
  if (env.EMAIL_TO_CONSOLE === "true") {
    console.log(`── Email (not sent: EMAIL_TO_CONSOLE) ──\nTo: ${message.to}\nSubject: ${message.subject}\n\n${message.text}\n──`);
    return;
  }
  const response = await fetch(RESEND_URL, {
    method: "POST",
    headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: env.EMAIL_FROM || DEFAULT_FROM, to: [message.to], subject: message.subject, text: message.text, html: message.html }),
  });
  if (!response.ok) throw new Error(`Resend ${response.status}: ${await response.text().catch(() => "")}`);
}

/**
 * Send this month's due usage emails. Returns how many went out.
 * @param {(text: string, params: unknown[]) => Promise<any[]>} query
 */
export async function sendUsageEmails(query, env) {
  if (!canEmail(env)) return 0;
  const rows = await query(CLAIM_DUE_STATEMENT, []);
  let sent = 0;
  const undone = new Set();
  for (const row of rows) {
    try {
      await send(env, usageEmail(row, env.APP_URL));
      sent++;
    } catch (error) {
      console.error(`usage email to a ${row.name} owner failed`, error);
      const key = `${row.workspaceId}:${row.month}`;
      if (!undone.has(key)) {
        undone.add(key);
        await query(UNCLAIM_STATEMENT, [row.workspaceId, row.month, row.level === REACHED_LEVEL ? WARN_LEVEL : 0, row.level]);
      }
    }
  }
  return sent;
}
