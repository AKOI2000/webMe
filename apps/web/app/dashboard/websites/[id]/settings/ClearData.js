"use client";

import { useActionState, useState } from "react";
import { CircleCheck, Eraser } from "lucide-react";
import styles from "../../websites.module.scss";

const SCOPES = [
  { id: "development", label: "Development data", hint: "Test visits from localhost and preview builds." },
  { id: "production", label: "Production data", hint: "Your live site's visits and events." },
  { id: "all", label: "All data", hint: "Both environments." },
];

/** Delete collected data, keep the website: pick which, type the domain. */
export default function ClearData({ action, domain, canDelete }) {
  const [state, formAction, pending] = useActionState(action, { errors: {} });
  const [typed, setTyped] = useState("");
  const [scope, setScope] = useState("development");
  const matches = typed.trim().toLowerCase() === domain;

  return (
    <section className={styles.danger} aria-labelledby="clear-heading">
      <div className={styles.groupHead}>
        <h2 id="clear-heading" className={styles.dangerTitle}>
          <Eraser aria-hidden="true" />
          Delete collected data
        </h2>
        <p className={styles.hint}>
          Removes events, visits and stats. The website, its keys and settings stay, and tracking carries on. This can&apos;t be undone.
        </p>
      </div>
      <div className={styles.groupBody}>
        {canDelete ? (
          <form action={formAction} className={styles.dangerForm} onSubmit={() => setTyped("")}>
            <fieldset className={styles.scopeField}>
              <legend className={styles.label}>Which data</legend>
              {SCOPES.map((s) => (
                <label key={s.id} className={styles.scopeOption}>
                  <input type="radio" name="scope" value={s.id} checked={scope === s.id} onChange={() => setScope(s.id)} />
                  <span>
                    <strong>{s.label}</strong>
                    <span className={styles.hint}>{s.hint}</span>
                  </span>
                </label>
              ))}
            </fieldset>
            <div className={styles.field}>
              <label className={styles.label} htmlFor="clear-confirm">
                Type <strong>{domain}</strong> to confirm
              </label>
              <input
                id="clear-confirm"
                name="confirm"
                className={styles.input}
                value={typed}
                onChange={(event) => setTyped(event.target.value)}
                autoComplete="off"
                autoCapitalize="none"
                spellCheck={false}
                aria-invalid={state.errors.confirm ? true : undefined}
                aria-describedby={state.errors.confirm ? "clear-confirm-error" : undefined}
              />
              {state.errors.confirm && (
                <p id="clear-confirm-error" className={styles.fieldError} role="alert">{state.errors.confirm}</p>
              )}
            </div>
            <button type="submit" className={styles.dangerButton} disabled={!matches || pending} aria-busy={pending}>
              {pending ? <span className={styles.spinner} aria-hidden="true" /> : <Eraser aria-hidden="true" />}
              {pending ? "Deleting…" : `Delete ${SCOPES.find((s) => s.id === scope).label.toLowerCase()}`}
            </button>
            {state.done && (
              <p className={styles.savedNote} role="status">
                <CircleCheck aria-hidden="true" />
                {state.done}
              </p>
            )}
          </form>
        ) : (
          <p className={styles.hint}>Only the workspace owner can delete collected data.</p>
        )}
      </div>
    </section>
  );
}
