"use client";

import { useActionState, useSyncExternalStore } from "react";
import { createWebsiteAction } from "../actions";
import styles from "../websites.module.scss";

const initialState = { errors: {}, values: {} };

// The browser's timezone. The server snapshot is null, so the first client
// render matches the server's HTML and React swaps in the real value after.
const noSubscribe = () => () => {};
const browserTimezone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;
const serverTimezone = () => null;

/**
 * @param {{
 *   workspaces: { id: string, name: string }[],
 *   timezones: { value: string, label: string }[],
 * }} props
 */
export default function NewWebsiteForm({ workspaces, timezones }) {
  const [state, formAction, pending] = useActionState(
    createWebsiteAction,
    initialState,
  );
  const { errors, values } = state;

  // Timezone default: what they last submitted, else the browser's own zone
  // (when it's in the list), else UTC. The select is uncontrolled: React 19
  // resets forms after an action, and a reset restores defaultValue, so the
  // choice survives a validation error. The key remounts it once the
  // browser's zone is known after hydration.
  const guess = useSyncExternalStore(
    noSubscribe,
    browserTimezone,
    serverTimezone,
  );
  const guessListed =
    guess && timezones.some((t) => t.value === guess) ? guess : null;
  const defaultTimezone = values.timezone || guessListed || "UTC";

  const fieldProps = (name) => ({
    id: name,
    name,
    "aria-invalid": errors[name] ? true : undefined,
    "aria-describedby": errors[name] ? `${name}-error` : `${name}-hint`,
  });

  return (
    <form action={formAction} className={styles.settingsForm} noValidate>
      <fieldset className={styles.group}>
        <legend className={styles.groupTitle}>Website details</legend>
        <div className={styles.groupBody}>
          {workspaces.length === 1 ? (
            <input type="hidden" name="workspaceId" value={workspaces[0].id} />
          ) : (
            <div className={styles.field}>
              <label className={styles.label} htmlFor="workspaceId">
                Workspace
              </label>
              <select
                id="workspaceId"
                name="workspaceId"
                className={styles.input}
              >
                {workspaces.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className={styles.field}>
            <label className={styles.label} htmlFor="name">
              Name
            </label>
            <input
              {...fieldProps("name")}
              className={styles.input}
              defaultValue={values.name}
              placeholder="My blog"
              autoComplete="off"
              maxLength={60}
              required
            />
            <FieldMessage
              name="name"
              error={errors.name}
              hint="Only you see this. Change it any time."
            />
          </div>

          <div className={styles.field}>
            <label className={styles.label} htmlFor="domain">
              Domain
            </label>
            <input
              {...fieldProps("domain")}
              className={styles.input}
              defaultValue={values.domain}
              placeholder="example.com"
              inputMode="url"
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              required
            />
            <FieldMessage
              name="domain"
              error={errors.domain}
              hint="Paste the address of your site. Subdomains are included."
            />
          </div>

          <div className={styles.field}>
            <label className={styles.label} htmlFor="timezone">
              Timezone
            </label>
            <select
              {...fieldProps("timezone")}
              key={defaultTimezone}
              className={styles.input}
              defaultValue={defaultTimezone}
            >
              {timezones.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </select>
            <FieldMessage
              name="timezone"
              error={errors.timezone}
              hint="Reports start each day at midnight in this timezone."
            />
          </div>
        </div>
      </fieldset>

      {errors.form && (
        <p className={styles.formError} role="alert">
          {errors.form}
        </p>
      )}

      <div className={styles.actions}>
        <button
          type="submit"
          className={styles.primary}
          disabled={pending}
          aria-busy={pending}
        >
          {pending && <span className={styles.spinner} aria-hidden="true" />}
          {pending ? "Adding website…" : "Add website"}
        </button>
      </div>
    </form>
  );
}

function FieldMessage({ name, error, hint }) {
  return error ? (
    <p id={`${name}-error`} className={styles.fieldError} role="alert">
      {error}
    </p>
  ) : (
    <p id={`${name}-hint`} className={styles.hint}>
      {hint}
    </p>
  );
}
