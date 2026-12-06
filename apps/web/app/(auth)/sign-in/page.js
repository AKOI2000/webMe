import { Suspense } from "react";
import { enabledSocialProviders } from "@/lib/auth";
import AuthForm from "../AuthForm";

export const metadata = { title: "Sign in" };

const NOTICES = {
  deleted: "Your account and its data were deleted.",
  reset: "Password changed. Sign in with your new password.",
};

// The form is static; only the notice depends on the URL, so it streams in.
export default function Page({ searchParams }) {
  return (
    <Suspense fallback={<AuthForm mode="sign-in" providers={enabledSocialProviders} />}>
      <SignIn searchParams={searchParams} />
    </Suspense>
  );
}

async function SignIn({ searchParams }) {
  const query = await searchParams;
  const notice = Object.keys(NOTICES).find((key) => query?.[key] === "1");

  return <AuthForm mode="sign-in" providers={enabledSocialProviders} notice={notice ? NOTICES[notice] : ""} />;
}
