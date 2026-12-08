import Link from "next/link";
import { BookOpen } from "lucide-react";
import styles from "./docLink.module.scss";

/**
 * "Learn more": a quiet link from a dashboard screen to the docs page that explains it.
 * @param {{ href: string, children: import("react").ReactNode }} props
 */
export default function DocLink({ href, children }) {
  return (
    <Link href={href} className={styles.docLink}>
      <BookOpen aria-hidden="true" />
      {children}
    </Link>
  );
}
