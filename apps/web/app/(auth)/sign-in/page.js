import { enabledSocialProviders } from "@/lib/auth";
import AuthForm from "../AuthForm";

export const metadata = { title: "Sign in · Analytics" };

export default function Page() {
  return <AuthForm mode="sign-in" providers={enabledSocialProviders} />;
}
