"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { useGlideMarker } from "./motion";
import styles from "./docs.module.scss";

/** The page's sections (its h2s), with the one you're reading marked. Wide screens only. */
export default function OnThisPage() {
  const pathname = usePathname();
  const [items, setItems] = useState([]);
  const [active, setActive] = useState(null);
  const listRef = useRef(null);
  const markerRef = useRef(null);
  // Keyed on the items too, so the marker is placed once they first render.
  useGlideMarker(listRef, markerRef, 'a[aria-current="true"]', `${pathname} ${active} ${items.length}`);

  useEffect(() => {
    const headings = [...document.querySelectorAll("article h2[id]")];
    // Read once the new page has painted. The heading's own text, without its "#" link.
    const frame = requestAnimationFrame(() => {
      setItems(headings.map((h) => ({ id: h.id, text: h.firstChild?.textContent ?? h.textContent })));
      setActive(headings[0]?.id ?? null);
    });
    if (!headings.length) return () => cancelAnimationFrame(frame);
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]) setActive(visible[0].target.id);
      },
      { rootMargin: "-80px 0px -65% 0px" }
    );
    headings.forEach((h) => observer.observe(h));
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, [pathname]);

  if (items.length < 2) return <aside className={styles.toc} aria-hidden="true" />;
  return (
    <aside className={styles.toc}>
      <nav aria-label="On this page">
        <p className={styles.tocTitle}>On this page</p>
        <ul ref={listRef} className={styles.tocList}>
          <li ref={markerRef} className={styles.tocMarker} aria-hidden="true" />
          {items.map((item) => (
            <li key={item.id}>
              <a href={`#${item.id}`} aria-current={item.id === active ? "true" : undefined}>
                {item.text}
              </a>
            </li>
          ))}
        </ul>
      </nav>
    </aside>
  );
}
