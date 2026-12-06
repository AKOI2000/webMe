import "server-only";

// Outgoing email: account emails (verify address, reset password, password
// changed). Sent through Resend's HTTP API when RESEND_API_KEY is set.
//
// Without a key, emails are printed to the server console instead, so the
// whole flow works locally with nothing to sign up for. In production a
// missing key is an error in the logs and the email is dropped (links are
// never printed there: they work like passwords).
// EMAIL_TO_CONSOLE=true forces console output (for local tests of a production build).

const RESEND_URL = "https://api.resend.com/emails";
const DEFAULT_FROM = "whosLooking <onboarding@resend.dev>";

/** True when emails really leave the server. */
export function emailConfigured() {
  return Boolean(process.env.RESEND_API_KEY) && process.env.EMAIL_TO_CONSOLE !== "true";
}

/**
 * Send one email. Throws when Resend refuses it, so the caller can tell the user.
 * @param {{ to: string, subject: string, text: string, html: string }} message
 */
export async function sendEmail({ to, subject, text, html }) {
  if (!emailConfigured()) {
    if (process.env.NODE_ENV === "production" && process.env.EMAIL_TO_CONSOLE !== "true") {
      console.error(`Email not sent ("${subject}"): RESEND_API_KEY isn't set.`);
      return;
    }
    console.log(`\n── Email (not sent: RESEND_API_KEY isn't set) ──\nTo: ${to}\nSubject: ${subject}\n\n${text}\n──\n`);
    return;
  }

  const response = await fetch(RESEND_URL, {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: process.env.EMAIL_FROM || DEFAULT_FROM, to: [to], subject, text, html }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    console.error(`Resend refused "${subject}" (${response.status}): ${detail}`);
    throw new Error("We couldn't send the email right now. Try again in a few minutes.");
  }
}

// ───────── Templates ─────────
// Plain words, one button, the link also written out (some clients strip buttons).

const escape = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

function layout({ heading, paragraphs, action, footnote }) {
  const body = paragraphs.map((p) => `<p style="margin:0 0 16px">${escape(p)}</p>`).join("");
  const button = action
    ? `<p style="margin:24px 0"><a href="${escape(action.url)}" style="display:inline-block;padding:12px 20px;border-radius:8px;background:#9a5b00;color:#ffffff;font-weight:600;text-decoration:none">${escape(action.label)}</a></p>
       <p style="margin:0 0 16px;font-size:13px;color:#6b6358">Or paste this link into your browser:<br><a href="${escape(action.url)}" style="color:#6b6358;word-break:break-all">${escape(action.url)}</a></p>`
    : "";
  const note = footnote ? `<p style="margin:24px 0 0;font-size:13px;color:#6b6358">${escape(footnote)}</p>` : "";
  return `<!DOCTYPE html><html><body style="margin:0;padding:32px 16px;background:#f7f5f1;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;font-size:15px;line-height:1.55;color:#1f1b16">
<div style="max-width:520px;margin:0 auto;padding:32px;background:#ffffff;border:1px solid #e6e1d8;border-radius:12px">
<p style="margin:0 0 24px;font-weight:600">whosLooking</p>
<h1 style="margin:0 0 16px;font-size:20px;line-height:1.3">${escape(heading)}</h1>
${body}${button}${note}
</div></body></html>`;
}

function textVersion({ heading, paragraphs, action, footnote }) {
  return [heading, "", ...paragraphs.flatMap((p) => [p, ""]), action ? `${action.label}: ${action.url}\n` : "", footnote ?? ""].join("\n").trim();
}

const render = (parts) => ({ subject: parts.subject, html: layout(parts), text: textVersion(parts) });

export function verifyEmailMessage({ name, url }) {
  return render({
    subject: "Confirm your email for whosLooking",
    heading: "Confirm your email",
    paragraphs: [`Hi ${name || "there"}, confirm this is your address so we can reach you about your account and your websites.`],
    action: { label: "Confirm email", url },
    footnote: "The link works for 24 hours. If you didn't create a whosLooking account, ignore this email.",
  });
}

export function resetPasswordMessage({ name, url }) {
  return render({
    subject: "Reset your whosLooking password",
    heading: "Reset your password",
    paragraphs: [`Hi ${name || "there"}, someone (hopefully you) asked to reset the password for this account.`],
    action: { label: "Choose a new password", url },
    footnote: "The link works for 1 hour and only once. If you didn't ask for this, ignore this email: your password stays the same.",
  });
}

export function passwordChangedMessage({ name, url }) {
  return render({
    subject: "Your whosLooking password was changed",
    heading: "Your password was changed",
    paragraphs: [
      `Hi ${name || "there"}, the password for this account was just changed, and every device was signed out.`,
      "If this wasn't you, reset your password now and check the websites in your account.",
    ],
    action: { label: "Reset password", url },
  });
}
