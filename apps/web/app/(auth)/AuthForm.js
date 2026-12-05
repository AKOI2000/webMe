"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { signIn, signUp } from "@/lib/auth-client";
import styles from "./auth.module.scss";

const PROVIDER_LABELS = { github: "GitHub", google: "Google" };
const AFTER_AUTH = "/dashboard";

/**
 * @param {{ mode: "sign-in" | "sign-up", providers: string[] }} props
 */
export default function AuthForm({ mode, providers }) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const isSignUp = mode === "sign-up";

  async function onSubmit(event) {
    event.preventDefault();
    setError("");
    setPending(true);
    const form = new FormData(event.currentTarget);
    const email = String(form.get("email"));
    const password = String(form.get("password"));

    const { error } = isSignUp
      ? await signUp.email({ name: String(form.get("name")), email, password })
      : await signIn.email({ email, password });

    if (error) {
      setError(error.message || "Something went wrong. Please try again.");
      setPending(false);
      return;
    }
    router.push(AFTER_AUTH);
    router.refresh();
  }

  async function onSocial(provider) {
    setError("");
    setPending(true);
    const { error } = await signIn.social({ provider, callbackURL: AFTER_AUTH });
    if (error) {
      setError(error.message || "Could not start sign-in.");
      setPending(false);
    }
  }

  return (
    <div className={styles.card}>
      <div>
        <h1 className={styles.title}>{isSignUp ? "Create your account" : "Sign in"}</h1>
        <p className={styles.subtitle}>
          {isSignUp
            ? "Privacy-friendly analytics for your websites."
            : "Welcome back."}
        </p>
      </div>

      {providers.length > 0 && (
        <>
          <div className={styles.social}>
            {providers.map((provider) => (
              <button
                key={provider}
                type="button"
                className={styles.button}
                disabled={pending}
                onClick={() => onSocial(provider)}
              >
                Continue with {PROVIDER_LABELS[provider] ?? provider}
              </button>
            ))}
          </div>
          <div className={styles.divider}>or</div>
        </>
      )}

      <form className={styles.form} onSubmit={onSubmit}>
        {isSignUp && (
          <label className={styles.label}>
            Name
            <input className={styles.input} name="name" autoComplete="name" required />
          </label>
        )}
        <label className={styles.label}>
          Email
          <input className={styles.input} name="email" type="email" autoComplete="email" required />
        </label>
        <label className={styles.label}>
          Password
          <input
            className={styles.input}
            name="password"
            type="password"
            autoComplete={isSignUp ? "new-password" : "current-password"}
            minLength={isSignUp ? 10 : undefined}
            required
          />
        </label>
        {error && <p className={styles.error} role="alert">{error}</p>}
        <button type="submit" className={`${styles.button} ${styles.primary}`} disabled={pending}>
          {pending ? "Please wait…" : isSignUp ? "Create account" : "Sign in"}
        </button>
      </form>

      <p className={styles.footer}>
        {isSignUp ? (
          <>Already have an account? <Link href="/sign-in">Sign in</Link></>
        ) : (
          <>New here? <Link href="/sign-up">Create an account</Link></>
        )}
      </p>
    </div>
  );
}
