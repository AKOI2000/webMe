import { Suspense } from "react";
import ForgotPasswordForm from "./ForgotPasswordForm";

export const metadata = { title: "Reset your password" };

export default function Page({ searchParams }) {
  return (
    <Suspense fallback={<ForgotPasswordForm />}>
      <Forgot searchParams={searchParams} />
    </Suspense>
  );
}

async function Forgot({ searchParams }) {
  const query = await searchParams;
  return <ForgotPasswordForm expired={query?.expired === "1"} />;
}
