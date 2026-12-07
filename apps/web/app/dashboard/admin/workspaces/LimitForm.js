"use client";

import { useActionState } from "react";
import { setLimitAction } from "./actions";
import styles from "../admin.module.scss";

/** @param {{ workspaceId: string, workspaceName: string, limit: number }} props */
export default function LimitForm({ workspaceId, workspaceName, limit }) {
  const [state, action, pending] = useActionState(setLimitAction.bind(null, workspaceId), { error: "", done: "" });
  const id = `limit-${workspaceId}`;
  return (
    <form action={action}>
      <div className={styles.limitForm}>
        <label htmlFor={id} className={styles.srOnly}>Monthly event limit for {workspaceName}</label>
        <input id={id} name="limit" inputMode="numeric" defaultValue={limit} aria-describedby={`${id}-status`} required />
        <button type="submit" disabled={pending} aria-busy={pending}>
          {pending ? "Saving…" : "Save"}
        </button>
      </div>
      <p id={`${id}-status`} className={styles.formStatus} data-tone={state.error ? "error" : state.done ? "ok" : undefined} role={state.error ? "alert" : "status"}>
        {state.error || state.done}
      </p>
    </form>
  );
}
