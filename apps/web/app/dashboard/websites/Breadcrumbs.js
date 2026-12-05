import Link from "next/link";
import { ChevronRight } from "lucide-react";
import styles from "./websites.module.scss";

/**
 * Where this screen sits. The last item is the current page.
 * @param {{ items: { href?: string, label: string }[] }} props
 */
export default function Breadcrumbs({ items }) {
  return (
    <nav aria-label="Breadcrumb">
      <ol className={styles.crumbs}>
        {items.map((item, index) => {
          const last = index === items.length - 1;
          return (
            <li key={item.label} className={styles.crumb}>
              {last || !item.href ? (
                <span aria-current={last ? "page" : undefined}>{item.label}</span>
              ) : (
                <Link href={item.href} className={styles.crumbLink}>{item.label}</Link>
              )}
              {!last && <ChevronRight className={styles.crumbSep} aria-hidden="true" />}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
