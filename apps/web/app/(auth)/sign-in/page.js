import { enabledSocialProviders } from "@/lib/auth";
import AuthForm from "../AuthForm";
import styles from "../auth.module.css";

export const metadata = { title: "Sign in · Analytics" };

export default function Page() {
  return (
    <main className={styles.wrap}>
      <AuthForm mode="sign-in" providers={enabledSocialProviders} />
    </main>
  );
}
