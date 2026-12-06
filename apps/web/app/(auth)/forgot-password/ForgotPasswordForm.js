"use client";

import { useState } from "react";
import Link from "next/link";
import { authClient } from "@/lib/auth-client";
import styles from "../auth.module.scss";

/** Ask for a reset link. The answer is the same whether or not the account exists. */
export default function ForgotPasswordForm({ expired = false }) {
  const [sentTo, setSentTo] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  async function onSubmit(event) {
    event.preventDefault();
    setError("");
    setPending(true);
    const email = String(new FormData(event.currentTarget).get("email")).trim();
    const { error } = await authClient.requestPasswordReset({ email, redirectTo: "/reset-password" });
    setPending(false);
    if (error) {
      setError(
        error.status === 429
          ? "Too many requests from this network. Wait a few minutes, then try again."
          : error.message || "Something went wrong. Try again."
      );
      return;
    }
    setSentTo(email);
  }

  return (
    <div className={styles.card}>
      <header className={styles.header}>
        <h1 className={styles.title}>Reset your password</h1>
        <p className={styles.subtitle}>
          {sentTo ? "Check your inbox." : "We'll email you a link to choose a new one."}
        </p>
      </header>

      {expired && !sentTo && (
        <p className={styles.error} role="alert">
          That reset link has expired or was already used. Ask for a new one below.
        </p>
      )}

      {sentTo ? (
        <div className={styles.sent} role="status">
          <p>
            If there&apos;s an account for <strong>{sentTo}</strong>, a reset link is on its way. It
            works for 1 hour.
          </p>
          <p>Nothing after a few minutes? Check spam, or make sure that&apos;s the address you signed up with.</p>
          <button type="button" className={styles.button} onClick={() => setSentTo("")}>
            Use a different email
          </button>
        </div>
      ) : (
        <form className={styles.form} onSubmit={onSubmit}>
          <div className={styles.field}>
            <label className={styles.label} htmlFor="email">Email</label>
            <input
              id="email"
              className={styles.input}
              name="email"
              type="email"
              autoComplete="email"
              inputMode="email"
              placeholder="you@company.com"
              required
            />
          </div>

          {error && (
            <p className={styles.error} role="alert">
              {error}
            </p>
          )}

          <button type="submit" className={`${styles.button} ${styles.primary}`} disabled={pending} aria-busy={pending}>
            {pending && <span className={styles.spinner} aria-hidden="true" />}
            {pending ? "Sending link…" : "Send reset link"}
          </button>
        </form>
      )}

      <p className={styles.footer}>
        Remembered it? <Link href="/sign-in">Sign in</Link>
      </p>
    </div>
  );
}
