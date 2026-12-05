import { enabledSocialProviders } from "@/lib/auth";
import AuthForm from "../AuthForm";
import styles from "../auth.module.scss";

export const metadata = { title: "Create account · Analytics" };

export default function Page() {
  return (
    <main className={styles.wrap}>
      <AuthForm mode="sign-up" providers={enabledSocialProviders} />
    </main>
  );
}
