"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Copy } from "lucide-react";
import styles from "../prose.module.scss";

const LANGUAGES = { html: "HTML", js: "JavaScript", jsx: "JavaScript", bash: "Terminal", sh: "Terminal", json: "JSON", text: "Text" };

/**
 * A code block with its language (or a file name) and a copy button.
 * @param {{ code: string, lang?: string, title?: string, wrap?: boolean }} props  wrap: long one-liners wrap instead of scrolling
 */
export default function CodeBlock({ code, lang = "text", title, wrap = false }) {
  const [copied, setCopied] = useState(false);
  const timer = useRef(null);
  useEffect(() => () => clearTimeout(timer.current), []);
  const text = code.replace(/\n$/, "");

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      clearTimeout(timer.current);
      timer.current = setTimeout(() => setCopied(false), 1500);
    } catch {
      // Clipboard blocked: the code stays selectable.
    }
  }

  return (
    <div className={styles.block}>
      <div className={styles.blockHead}>
        <span>{title ?? LANGUAGES[lang] ?? lang}</span>
        <button type="button" className={styles.copy} onClick={copy} data-copied={copied || undefined} aria-label={`Copy ${title ?? "code"}`}>
          {copied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
          <span aria-live="polite">{copied ? "Copied" : "Copy"}</span>
        </button>
      </div>
      <pre className={styles.pre} data-wrap={wrap || undefined}>
        <code>{text}</code>
      </pre>
    </div>
  );
}
