"use client";

import { useActionState, useState } from "react";
import { AlertTriangle, Trash2 } from "lucide-react";
import styles from "../../websites.module.scss";

/** Delete section: the button only enables once the domain is typed exactly. */
export default function DeleteWebsite({ action, domain, canDelete }) {
  const [state, formAction, pending] = useActionState(action, { errors: {} });
  const [typed, setTyped] = useState("");
  const matches = typed.trim().toLowerCase() === domain;

  return (
    <section className={styles.danger} aria-labelledby="delete-heading">
      <div className={styles.groupHead}>
        <h2 id="delete-heading" className={styles.dangerTitle}>
          <AlertTriangle aria-hidden="true" />
          Delete website
        </h2>
        <p className={styles.hint}>
          Removes {domain}, its keys and all of its collected events. This can&apos;t be undone.
        </p>
      </div>
      <div className={styles.groupBody}>

      {canDelete ? (
        <form action={formAction} className={styles.dangerForm}>
          <div className={styles.field}>
            <label className={styles.label} htmlFor="confirm">
              Type <strong>{domain}</strong> to confirm
            </label>
            <input
              id="confirm"
              name="confirm"
              className={styles.input}
              value={typed}
              onChange={(event) => setTyped(event.target.value)}
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              aria-invalid={state.errors.confirm ? true : undefined}
              aria-describedby={state.errors.confirm ? "confirm-error" : undefined}
            />
            {state.errors.confirm && (
              <p id="confirm-error" className={styles.fieldError} role="alert">{state.errors.confirm}</p>
            )}
          </div>
          <button type="submit" className={styles.dangerButton} disabled={!matches || pending} aria-busy={pending}>
            {pending ? <span className={styles.spinner} aria-hidden="true" /> : <Trash2 aria-hidden="true" />}
            {pending ? "Deleting…" : "Delete website"}
          </button>
        </form>
      ) : (
        <p className={styles.hint}>Only the workspace owner can delete this website.</p>
      )}
      </div>
    </section>
  );
}
