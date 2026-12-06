"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import { AccountError, deleteAccount } from "@/lib/account";

/** Delete the signed-in account, clear its cookies, and land on sign-in. */
export async function deleteAccountAction(_prevState, formData) {
  const session = await getSession();
  if (!session) redirect("/sign-in");
  try {
    await deleteAccount(session.user.id, formData.get("confirm"));
  } catch (error) {
    if (error instanceof AccountError) return { errors: { [error.field]: error.message } };
    console.error("deleteAccount failed", error);
    return { errors: { form: "Couldn't delete the account. Try again." } };
  }
  // The sessions are gone with the user; drop the now-useless cookies too.
  const store = await cookies();
  for (const cookie of store.getAll()) if (cookie.name.includes("better-auth")) store.delete(cookie.name);
  redirect("/sign-in?deleted=1");
}
