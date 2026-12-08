import Link from "next/link";
import styles from "@/app/docs/prose.module.scss";
import CodeBlock from "@/app/docs/components/CodeBlock";
import { Lead, Note, Tip, Warning, Steps, Step, Cards, Card } from "@/app/docs/components/blocks";
import { ScriptTag, NextLayout, NextPagesApp, NextEnvScript, NpmInit, IngestCode, ApiBase, CurlStats, NextStats } from "@/app/docs/components/Snippets";

// How MDX (the docs pages) renders: each markdown element gets the docs styles,
// and the docs' own blocks (<Note>, <Steps>, <ScriptTag>…) work without an import.

function heading(Tag, className) {
  return function Heading({ id, children }) {
    return (
      <Tag id={id} className={className}>
        {children}
        {id && (
          <a href={`#${id}`} className={styles.anchor} aria-label="Link to this section">
            #
          </a>
        )}
      </Tag>
    );
  };
}

function A({ href = "", children }) {
  if (href.startsWith("/") || href.startsWith("#")) {
    return (
      <Link href={href} className={styles.a}>
        {children}
      </Link>
    );
  }
  return (
    <a href={href} className={styles.a} target="_blank" rel="noreferrer">
      {children}
    </a>
  );
}

// A fenced block arrives as <pre><code className="language-x">text</code></pre>.
function Pre({ children }) {
  const { className = "", children: code = "" } = children?.props ?? {};
  return <CodeBlock code={String(code)} lang={className.replace("language-", "") || "text"} />;
}

const components = {
  h1: ({ children }) => <h1 className={styles.h1}>{children}</h1>,
  h2: heading("h2", styles.h2),
  h3: heading("h3", styles.h3),
  p: ({ children }) => <p className={styles.p}>{children}</p>,
  a: A,
  ul: ({ children }) => <ul className={styles.ul}>{children}</ul>,
  ol: ({ children }) => <ol className={styles.ol}>{children}</ol>,
  strong: ({ children }) => <strong className={styles.strong}>{children}</strong>,
  hr: () => <hr className={styles.hr} />,
  code: ({ children }) => <code className={styles.code}>{children}</code>,
  pre: Pre,
  table: ({ children }) => (
    <div className={styles.tableWrap}>
      <table className={styles.table}>{children}</table>
    </div>
  ),
  Lead,
  Note,
  Tip,
  Warning,
  Steps,
  Step,
  Cards,
  Card,
  ScriptTag,
  NextLayout,
  NextPagesApp,
  NextEnvScript,
  NpmInit,
  IngestCode,
  ApiBase,
  CurlStats,
  NextStats,
};

export function useMDXComponents() {
  return components;
}
