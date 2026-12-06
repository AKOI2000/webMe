"use client";

import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import { KeyRound, Plus, TriangleAlert } from "lucide-react";
import CopyButton from "../CopyButton";
import { createApiKeyAction, revokeApiKeyAction } from "./actions";
import site from "../../websites.module.scss";
import styles from "./api.module.scss";

/**
 * Create, show once, list and revoke secret keys.
 * @param {{ websiteId: string, keys: { id: string, name: string, start: string, created: string, lastUsed: string | null }[], max: number }} props
 */
export default function ApiKeys({ websiteId, keys, max }) {
  const [state, formAction, pending] = useActionState(createApiKeyAction.bind(null, websiteId), { errors: {}, values: {} });
  const revealRef = useRef(null);
  const created = state.created;

  // Bring the new key into view and focus, so it's read before anything else.
  useEffect(() => {
    if (created) revealRef.current?.focus();
  }, [created]);

  return (
    <div className={styles.keys}>
      {created && (
        <div ref={revealRef} tabIndex={-1} className={styles.reveal} role="status" aria-labelledby="new-key-title">
          <p id="new-key-title" className={styles.revealTitle}>
            <TriangleAlert aria-hidden="true" />
            Copy the key for {created.name} now. It won&apos;t be shown again.
          </p>
          <div className={site.keyRow}>
            <code className={site.key}>{created.key}</code>
            <CopyButton value={created.key} label={`Copy the key for ${created.name}`} />
          </div>
          <p className={site.hint}>
            Keep it on your server, for example in <code className={site.codeWord}>WHOSLOOKING_API_KEY</code> in your <code className={site.codeWord}>.env</code>. Anyone with it can read this website&apos;s reports.
          </p>
        </div>
      )}

      {keys.length > 0 ? (
        <ul className={site.ledger}>
          {keys.map((key) => (
            <KeyRow key={key.id} websiteId={websiteId} apiKey={key} />
          ))}
        </ul>
      ) : (
        <p className={styles.empty}>
          <KeyRound aria-hidden="true" />
          No keys yet. Create one to read this website&apos;s reports from your own app.
        </p>
      )}

      {keys.length < max ? (
        <form action={formAction} className={styles.create} noValidate>
          <div className={site.field}>
            <label htmlFor="key-name" className={site.label}>New key</label>
            <div className={styles.createRow}>
              <input
                id="key-name"
                name="name"
                className={site.input}
                placeholder="Where it's used, e.g. Marketing site"
                defaultValue={state.values?.name ?? ""}
                key={created?.key ?? "new"}
                maxLength={60}
                autoComplete="off"
                aria-invalid={Boolean(state.errors.name) || undefined}
                aria-describedby={state.errors.name ? "key-name-error" : undefined}
              />
              <button type="submit" className={site.primary} disabled={pending}>
                {pending ? <span className={site.spinner} aria-hidden="true" /> : <Plus aria-hidden="true" />}
                Create key
              </button>
            </div>
            {state.errors.name && <p id="key-name-error" className={site.fieldError}>{state.errors.name}</p>}
          </div>
          {state.errors.form && <p className={site.formError} role="alert">{state.errors.form}</p>}
        </form>
      ) : (
        <p className={site.hint}>This website has {max} keys, the most it can have. Revoke one to create another.</p>
      )}
    </div>
  );
}

function KeyRow({ websiteId, apiKey }) {
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();

  function revoke() {
    startTransition(async () => {
      const result = await revokeApiKeyAction(websiteId, apiKey.id);
      if (result?.error) setError(result.error);
    });
  }

  return (
    <li className={styles.keyItem}>
      <div className={styles.keyInfo}>
        <h3 className={styles.keyName}>{apiKey.name}</h3>
        <p className={styles.keyMeta}>
          <code className={site.codeWord}>{apiKey.start}…</code>
          <span>Created {apiKey.created}</span>
          <span>{apiKey.lastUsed ? `Last used ${apiKey.lastUsed}` : "Never used"}</span>
        </p>
        {error && <p className={site.fieldError} role="alert">{error}</p>}
      </div>
      {confirming ? (
        <div className={styles.confirm} role="group" aria-label={`Revoke ${apiKey.name}?`}>
          <span className={styles.confirmText}>Apps using it stop working at once.</span>
          <button type="button" className={styles.cancel} onClick={() => setConfirming(false)} disabled={pending}>Cancel</button>
          <button type="button" className={styles.revokeConfirm} onClick={revoke} disabled={pending} autoFocus>
            {pending && <span className={site.spinner} aria-hidden="true" />}
            Revoke key
          </button>
        </div>
      ) : (
        <button type="button" className={styles.revoke} onClick={() => setConfirming(true)} aria-label={`Revoke ${apiKey.name}`}>
          Revoke
        </button>
      )}
    </li>
  );
}
