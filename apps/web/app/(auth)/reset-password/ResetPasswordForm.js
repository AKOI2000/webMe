"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { authClient } from "@/lib/auth-client";
import styles from "../auth.module.scss";

const MIN_PASSWORD = 10;

/** Choose a new password with the token from the reset email. */
export default function ResetPasswordForm({ token }) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  async function onSubmit(event) {
    event.preventDefault();
    setError("");
    setPending(true);
    const newPassword = String(new FormData(event.currentTarget).get("password"));
    const { error } = await authClient.resetPassword({ newPassword, token });
    if (error) {
      if (error.code === "INVALID_TOKEN") {
        router.replace("/forgot-password?expired=1");
        return;
      }
      setError(error.message || "Something went wrong. Try again.");
      setPending(false);
      return;
    }
    router.replace("/sign-in?reset=1");
  }

  return (
    <div className={styles.card}>
      <header className={styles.header}>
        <h1 className={styles.title}>Choose a new password</h1>
        <p className={styles.subtitle}>Every device signed in to your account will be signed out.</p>
      </header>

      <form className={styles.form} onSubmit={onSubmit}>
        <div className={styles.field}>
          <div className={styles.labelRow}>
            <label className={styles.label} htmlFor="password">New password</label>
            <span id="password-hint" className={styles.hint}>
              {MIN_PASSWORD}+ characters
            </span>
          </div>
          <div className={styles.passwordWrap}>
            <input
              id="password"
              className={styles.input}
              name="password"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              placeholder="Choose a strong password"
              minLength={MIN_PASSWORD}
              aria-describedby="password-hint"
              required
              autoFocus
            />
            <button
              type="button"
              className={styles.reveal}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => setShowPassword((v) => !v)}
              aria-pressed={showPassword}
              aria-controls="password"
            >
              {showPassword ? "Hide" : "Show"}
            </button>
          </div>
        </div>

        {error && (
          <p className={styles.error} role="alert">
            {error}
          </p>
        )}

        <button type="submit" className={`${styles.button} ${styles.primary}`} disabled={pending} aria-busy={pending}>
          {pending && <span className={styles.spinner} aria-hidden="true" />}
          {pending ? "Saving…" : "Save new password"}
        </button>
      </form>

      <p className={styles.footer}>
        <Link href="/sign-in">Back to sign in</Link>
      </p>
    </div>
  );
}
