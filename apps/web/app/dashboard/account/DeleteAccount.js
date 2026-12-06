"use client";

import { useActionState, useState } from "react";
import { AlertTriangle, Trash2 } from "lucide-react";
import { deleteAccountAction } from "./actions";
import styles from "../websites/websites.module.scss";

/** Delete account: lists what goes with it, enables once the email is typed. */
export default function DeleteAccount({ email, solo, blockedBy }) {
  const [state, formAction, pending] = useActionState(deleteAccountAction, { errors: {} });
  const [typed, setTyped] = useState("");
  const matches = typed.trim().toLowerCase() === email.toLowerCase();

  return (
    <section className={styles.danger} aria-labelledby="delete-account-heading">
      <div className={styles.groupHead}>
        <h2 id="delete-account-heading" className={styles.dangerTitle}>
          <AlertTriangle aria-hidden="true" />
          Delete account
        </h2>
        <p className={styles.hint}>
          {solo.length
            ? `Deletes your account and ${solo.map((w) => `${w.name} (${w.websites} ${w.websites === 1 ? "website" : "websites"})`).join(", ")}, with every website's events, reports and keys. This can't be undone.`
            : "Deletes your account and signs you out everywhere. This can't be undone."}
        </p>
      </div>
      <div className={styles.groupBody}>
        {blockedBy ? (
          <p className={styles.hint}>You own {blockedBy}, which other people use. Ask another member to take it over before deleting your account.</p>
        ) : (
          <form action={formAction} className={styles.dangerForm}>
            <div className={styles.field}>
              <label className={styles.label} htmlFor="account-confirm">
                Type <strong>{email}</strong> to confirm
              </label>
              <input
                id="account-confirm"
                name="confirm"
                type="email"
                className={styles.input}
                value={typed}
                onChange={(event) => setTyped(event.target.value)}
                autoComplete="off"
                autoCapitalize="none"
                spellCheck={false}
                aria-invalid={state.errors.confirm ? true : undefined}
                aria-describedby={state.errors.confirm ? "account-confirm-error" : undefined}
              />
              {state.errors.confirm && (
                <p id="account-confirm-error" className={styles.fieldError} role="alert">{state.errors.confirm}</p>
              )}
            </div>
            {state.errors.form && <p className={styles.formError} role="alert">{state.errors.form}</p>}
            <button type="submit" className={styles.dangerButton} disabled={!matches || pending} aria-busy={pending}>
              {pending ? <span className={styles.spinner} aria-hidden="true" /> : <Trash2 aria-hidden="true" />}
              {pending ? "Deleting…" : "Delete account"}
            </button>
          </form>
        )}
      </div>
    </section>
  );
}
