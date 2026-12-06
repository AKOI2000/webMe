"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { CircleCheck, MailWarning } from "lucide-react";
import { authClient } from "@/lib/auth-client";
import styles from "./shell.module.scss";

const VERIFIED_URL = "/dashboard?verified=1";

const LINK_ERRORS = {
  TOKEN_EXPIRED: "That confirmation link has expired.",
  INVALID_TOKEN: "That confirmation link isn't valid any more.",
};

/**
 * Unconfirmed: what's blocked and a Resend button. Confirmed: a one-time
 * "Email confirmed" when arriving from the link (?verified=1).
 * @param {{ email: string, verified: boolean }} props
 */
export default function VerifyEmailNotice({ email, verified }) {
  const params = useSearchParams();
  const [state, setState] = useState("idle"); // idle | sending | sent | error
  const [message, setMessage] = useState("");

  if (verified) {
    if (params.get("verified") !== "1" || params.get("error")) return null;
    return (
      <div className={styles.usageBanners}>
        <p className={styles.usageBanner} data-level="ok" role="status">
          <CircleCheck aria-hidden="true" />
          <span>Email confirmed. You can add websites now.</span>
        </p>
      </div>
    );
  }

  async function resend() {
    setState("sending");
    const { error } = await authClient.sendVerificationEmail({ email, callbackURL: VERIFIED_URL });
    if (error) {
      setState("error");
      setMessage(error.status === 429 ? "Too many emails sent. Wait a few minutes, then try again." : error.message || "Couldn't send the email. Try again.");
      return;
    }
    setState("sent");
  }

  const linkError = LINK_ERRORS[params.get("error")];

  return (
    <div className={styles.usageBanners}>
      <p className={styles.usageBanner} data-level={linkError ? "reached" : "warn"} role={linkError ? "alert" : "status"}>
        <MailWarning aria-hidden="true" />
        <span>
          {linkError ? `${linkError} ` : ""}
          Confirm your email to add websites. {state === "sent" ? "A new link is on its way to" : "We sent a link to"}{" "}
          <strong>{email}</strong>
          {state === "sent" ? "; it works for 24 hours." : "."}
          {state === "error" && <> {message}</>}
        </span>
        {state !== "sent" && (
          <button type="button" className={styles.bannerAction} onClick={resend} disabled={state === "sending"} aria-busy={state === "sending"}>
            {state === "sending" ? "Sending…" : linkError ? "Send a new link" : "Resend email"}
          </button>
        )}
      </p>
    </div>
  );
}
