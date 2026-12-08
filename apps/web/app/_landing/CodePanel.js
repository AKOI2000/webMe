"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Copy } from "lucide-react";
import styles from "../landing.module.scss";

/**
 * A file name, a copy button and the code. `highlight` (optional) is shown in
 * amber wherever it appears: the part the reader replaces or that the system issued.
 * @param {{ file: string, code: string, highlight?: string }} props
 */
export default function CodePanel({ file, code, highlight }) {
  const [copied, setCopied] = useState(false);
  const timer = useRef(null);
  useEffect(() => () => clearTimeout(timer.current), []);

  async function copy() {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      clearTimeout(timer.current);
      timer.current = setTimeout(() => setCopied(false), 1500);
    } catch {
      // Clipboard blocked: the code stays selectable.
    }
  }

  const parts = highlight ? code.split(highlight) : [code];
  return (
    <div className={styles.code}>
      <div className={styles.codeHead}>
        <span>{file}</span>
        <button type="button" className={styles.copy} onClick={copy} data-copied={copied || undefined} aria-label={`Copy ${file}`}>
          <span className={styles.copyIcons} aria-hidden="true">
            <Copy />
            <Check />
          </span>
          <span aria-live="polite">{copied ? "Copied" : "Copy"}</span>
        </button>
      </div>
      <pre className={styles.pre}>
        <code>
          {parts.map((part, i) => (
            <span key={i}>
              {part}
              {i < parts.length - 1 && <mark>{highlight}</mark>}
            </span>
          ))}
        </code>
      </pre>
    </div>
  );
}
