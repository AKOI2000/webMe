"use client";

import { useActionState } from "react";
import { CircleCheck } from "lucide-react";
import styles from "../../websites.module.scss";

/**
 * @param {{
 *   action: (prev: any, formData: FormData) => Promise<any>,
 *   initial: Record<string, string>,
 *   timezones: { value: string, label: string }[],
 *   retentionDays: number,
 * }} props
 */
const FIELDS_WITH_MESSAGES = ["name", "domain", "timezone", "allowedHostnames", "keepQueryParams"];

export default function SettingsForm({ action, initial, timezones, retentionDays }) {
  const [state, formAction, pending] = useActionState(action, {
    errors: {},
    values: initial,
    saved: false,
  });
  const { errors, values } = state;
  // An error for a field with no message slot of its own still has to be seen.
  const otherError = Object.entries(errors).find(([field]) => !FIELDS_WITH_MESSAGES.includes(field))?.[1];

  const fieldProps = (name) => ({
    id: name,
    name,
    "aria-invalid": errors[name] ? true : undefined,
    "aria-describedby": errors[name] ? `${name}-error` : `${name}-hint`,
  });

  return (
    // key: after a save, remount with the cleaned-up values from the server.
    <form key={state.savedAt ?? "initial"} action={formAction} className={styles.settingsForm} noValidate>
      <fieldset className={styles.group}>
        <legend className={styles.groupTitle}>General</legend>
        <div className={styles.groupBody}>

        <div className={styles.field}>
          <label className={styles.label} htmlFor="name">Name</label>
          <input {...fieldProps("name")} className={styles.input} defaultValue={values.name} maxLength={60} autoComplete="off" required />
          <FieldMessage name="name" error={errors.name} hint="Only you see this." />
        </div>

        <div className={styles.field}>
          <label className={styles.label} htmlFor="domain">Domain</label>
          <input
            {...fieldProps("domain")}
            className={styles.input}
            defaultValue={values.domain}
            inputMode="url"
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            required
          />
          <FieldMessage
            name="domain"
            error={errors.domain}
            hint="Events from this domain and its subdomains are accepted with the live key."
          />
        </div>

        <div className={styles.field}>
          <label className={styles.label} htmlFor="timezone">Timezone</label>
          <select {...fieldProps("timezone")} key={values.timezone} className={styles.input} defaultValue={values.timezone}>
            {timezones.map((t) => (
              <option key={t.value} value={t.value}>{t.label}</option>
            ))}
          </select>
          <FieldMessage name="timezone" error={errors.timezone} hint="Reports start each day at midnight in this timezone." />
        </div>
        </div>
      </fieldset>

      <fieldset className={styles.group}>
        <legend className={styles.groupTitle}>Tracking</legend>
        <div className={styles.groupBody}>

        <div className={styles.field}>
          <label className={styles.label} htmlFor="allowedHostnames">Extra domains</label>
          <textarea
            {...fieldProps("allowedHostnames")}
            className={styles.textarea}
            defaultValue={values.allowedHostnames}
            rows={3}
            placeholder={"example.net\nshop.example.org"}
            autoCapitalize="none"
            spellCheck={false}
          />
          <FieldMessage
            name="allowedHostnames"
            error={errors.allowedHostnames}
            hint="Other domains allowed to send events with the live key, one per line. The development key works from any address."
          />
        </div>

        <div className={styles.field}>
          <label className={styles.label} htmlFor="keepQueryParams">Query parameters to keep</label>
          <textarea
            {...fieldProps("keepQueryParams")}
            className={styles.textarea}
            defaultValue={values.keepQueryParams}
            rows={2}
            placeholder={"page\ncategory"}
            autoCapitalize="none"
            spellCheck={false}
          />
          <FieldMessage
            name="keepQueryParams"
            error={errors.keepQueryParams}
            hint="Query strings are removed from page addresses because they can hold emails or tokens. List the ones that are safe and useful. Campaign tags (utm_*, ref) are always read."
          />
        </div>

        <div className={styles.checkField}>
          <input
            type="checkbox"
            id="identifiedMode"
            name="identifiedMode"
            className={styles.checkbox}
            defaultChecked={values.identifiedMode === "on"}
            aria-describedby="identifiedMode-hint"
          />
          <div className={styles.field}>
            <label className={styles.label} htmlFor="identifiedMode">Identified mode</label>
            <p id="identifiedMode-hint" className={styles.hint}>
              Let the tracking script send your own visitor ID, so returning visitors are counted once across
              days. You&apos;re responsible for asking consent where the law requires it. IDs are hashed before
              they&apos;re stored.
            </p>
          </div>
        </div>
        </div>
      </fieldset>

      <fieldset className={styles.group}>
        <legend className={styles.groupTitle}>Data</legend>
        <div className={styles.groupBody}>
        <div className={styles.field}>
          <p className={styles.label}>Retention</p>
          <p className={styles.hint}>
            Raw events are kept for {retentionDays} days on the free plan, then deleted.
          </p>
        </div>
        </div>
      </fieldset>

      {otherError && <p className={styles.formError} role="alert">{otherError}</p>}

      <div className={styles.actions}>
        <button type="submit" className={styles.primary} disabled={pending} aria-busy={pending}>
          {pending && <span className={styles.spinner} aria-hidden="true" />}
          {pending ? "Saving…" : "Save changes"}
        </button>
        {state.saved && !pending && (
          <p className={styles.savedNote} role="status">
            <CircleCheck aria-hidden="true" />
            Changes saved.
          </p>
        )}
      </div>
    </form>
  );
}

function FieldMessage({ name, error, hint }) {
  return error ? (
    <p id={`${name}-error`} className={styles.fieldError} role="alert">{error}</p>
  ) : (
    <p id={`${name}-hint`} className={styles.hint}>{hint}</p>
  );
}
