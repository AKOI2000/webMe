import { Suspense } from "react";
import { redirect } from "next/navigation";
import ResetPasswordForm from "./ResetPasswordForm";

export const metadata = { title: "Choose a new password" };

// The email link goes through /api/auth/reset-password/<token>, which checks
// the token and lands here with ?token=… (or ?error=INVALID_TOKEN).
export default function Page({ searchParams }) {
  return (
    <Suspense fallback={null}>
      <Reset searchParams={searchParams} />
    </Suspense>
  );
}

async function Reset({ searchParams }) {
  const query = await searchParams;
  const token = typeof query?.token === "string" ? query.token : "";
  if (!token || query?.error) redirect("/forgot-password?expired=1");
  return <ResetPasswordForm token={token} />;
}
