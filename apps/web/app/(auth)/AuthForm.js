"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { signIn, signUp } from "@/lib/auth-client";
import { afterSignInPath } from "./actions";
import { GitHubIcon, GoogleIcon } from "./icons";
import styles from "./auth.module.scss";

const PROVIDERS = {
  github: { label: "GitHub", Icon: GitHubIcon },
  google: { label: "Google", Icon: GoogleIcon },
};
const AFTER_AUTH = "/dashboard";
const MIN_PASSWORD = 10;
// Where the confirmation link in the sign-up email lands.
const VERIFIED_URL = "/dashboard?verified=1";

/**
 * @param {{ mode: "sign-in" | "sign-up", providers: string[], notice?: string }} props
 */
export default function AuthForm({ mode, providers, notice = "" }) {
  const router = useRouter();
  const [error, setError] = useState("");
  // Which action is running: "email", a provider id, or null.
  const [pending, setPending] = useState(null);
  const [showPassword, setShowPassword] = useState(false);
  const isSignUp = mode === "sign-up";
  const busy = pending !== null;

  async function onSubmit(event) {
    event.preventDefault();
    setError("");
    setPending("email");
    const form = new FormData(event.currentTarget);
    const email = String(form.get("email")).trim();
    const password = String(form.get("password"));

    const { error } = isSignUp
      ? await signUp.email({ name: String(form.get("name")).trim(), email, password, callbackURL: VERIFIED_URL })
      : await signIn.email({ email, password });

    if (error) {
      setError(error.message || "Something went wrong. Try again.");
      setPending(null);
      return;
    }
    // Admins signing in with email and password go straight to the admin dashboard.
    const destination = isSignUp ? AFTER_AUTH : await afterSignInPath().catch(() => AFTER_AUTH);
    router.push(destination);
    router.refresh();
  }

  async function onSocial(provider) {
    setError("");
    setPending(provider);
    const { error } = await signIn.social({ provider, callbackURL: AFTER_AUTH });
    if (error) {
      setError(error.message || `Couldn't connect to ${PROVIDERS[provider]?.label ?? provider}. Try again.`);
      setPending(null);
    }
  }

  return (
    <div className={styles.card}>
      <header className={styles.header}>
        <h1 className={styles.title}>{isSignUp ? "Create your account" : "Sign in"}</h1>
        <p className={styles.subtitle}>
          {isSignUp
            ? "Add your first website in under a minute."
            : "Welcome back. Your dashboards are waiting."}
        </p>
      </header>

      {notice && (
        <p className={styles.notice} role="status">
          {notice}
        </p>
      )}

      {providers.length > 0 && (
        <>
          <div className={styles.social}>
            {providers.map((provider) => {
              const { label, Icon } = PROVIDERS[provider] ?? { label: provider, Icon: null };
              return (
                <button
                  key={provider}
                  type="button"
                  className={styles.button}
                  disabled={busy}
                  aria-busy={pending === provider}
                  onClick={() => onSocial(provider)}
                >
                  {pending === provider ? (
                    <span className={styles.spinner} aria-hidden="true" />
                  ) : (
                    Icon && <Icon className={styles.providerIcon} />
                  )}
                  {pending === provider ? `Connecting to ${label}…` : `Continue with ${label}`}
                </button>
              );
            })}
          </div>
          <div className={styles.divider}>
            <span>or use your email</span>
          </div>
        </>
      )}

      <form className={styles.form} onSubmit={onSubmit}>
        {isSignUp && (
          <div className={styles.field}>
            <label className={styles.label} htmlFor="name">Name</label>
            <input
              id="name"
              className={styles.input}
              name="name"
              autoComplete="name"
              placeholder="Your name"
              required
            />
          </div>
        )}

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

        <div className={styles.field}>
          <div className={styles.labelRow}>
            <label className={styles.label} htmlFor="password">Password</label>
            {isSignUp ? (
              <span id="password-hint" className={styles.hint}>
                {MIN_PASSWORD}+ characters
              </span>
            ) : (
              <Link href="/forgot-password" className={styles.inlineLink}>
                Forgot password?
              </Link>
            )}
          </div>
          <div className={styles.passwordWrap}>
            <input
              id="password"
              className={styles.input}
              name="password"
              type={showPassword ? "text" : "password"}
              autoComplete={isSignUp ? "new-password" : "current-password"}
              placeholder={isSignUp ? "Choose a strong password" : "Your password"}
              minLength={isSignUp ? MIN_PASSWORD : undefined}
              aria-describedby={isSignUp ? "password-hint" : undefined}
              required
            />
            <button
              type="button"
              className={styles.reveal}
              // Keep the cursor in the password field while toggling.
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

        <button
          type="submit"
          className={`${styles.button} ${styles.primary}`}
          disabled={busy}
          aria-busy={pending === "email"}
        >
          {pending === "email" && <span className={styles.spinner} aria-hidden="true" />}
          {pending === "email"
            ? isSignUp ? "Creating account…" : "Signing in…"
            : isSignUp ? "Create account" : "Sign in"}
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
