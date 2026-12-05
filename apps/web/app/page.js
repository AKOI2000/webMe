import Link from "next/link";
import styles from "./page.module.scss";

export default function Home() {
  return (
    <main className={styles.main}>
      <h1 className={styles.title}>Website analytics for developers.</h1>
      <p className={styles.lead}>
        Privacy-friendly by default. Clear numbers you can trust. Free to start.
      </p>
      <div className={styles.actions}>
        <Link href="/sign-up" className={`${styles.button} ${styles.primary}`}>
          Get started
        </Link>
        <Link href="/sign-in" className={styles.button}>
          Sign in
        </Link>
      </div>
    </main>
  );
}
