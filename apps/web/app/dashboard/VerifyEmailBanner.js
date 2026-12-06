import { requireSession } from "@/lib/session";
import VerifyEmailNotice from "./VerifyEmailNotice";

/** Under the top bar until the account's email is confirmed (and once, right after). */
export default async function VerifyEmailBanner() {
  const { user } = await requireSession();
  return <VerifyEmailNotice email={user.email} verified={Boolean(user.emailVerified)} />;
}
