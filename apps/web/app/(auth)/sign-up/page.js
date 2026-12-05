import { enabledSocialProviders } from "@/lib/auth";
import AuthForm from "../AuthForm";

export const metadata = { title: "Create account · Analytics" };

export default function Page() {
  return <AuthForm mode="sign-up" providers={enabledSocialProviders} />;
}
