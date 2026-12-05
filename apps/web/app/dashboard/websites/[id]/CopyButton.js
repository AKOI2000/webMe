"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Copy } from "lucide-react";
import styles from "../websites.module.scss";

/** Copies `value` and confirms with a tick and "Copied" for 1.5s. */
export default function CopyButton({ value, label }) {
  const [copied, setCopied] = useState(false);
  const timer = useRef(null);
  useEffect(() => () => clearTimeout(timer.current), []);

  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      clearTimeout(timer.current);
      timer.current = setTimeout(() => setCopied(false), 1500);
    } catch {
      // Clipboard blocked (insecure context or permissions): the key stays selectable.
    }
  }

  return (
    <button
      type="button"
      className={styles.copy}
      onClick={copy}
      aria-label={label}
      data-copied={copied || undefined}
    >
      <span className={styles.copyIcons} aria-hidden="true">
        {copied ? <Check key="done" className={styles.copyIcon} /> : <Copy key="idle" className={styles.copyIcon} />}
      </span>
      <span aria-live="polite">{copied ? "Copied" : "Copy"}</span>
    </button>
  );
}
