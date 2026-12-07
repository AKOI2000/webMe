"use server";

import { revalidatePath } from "next/cache";
import { unstable_rethrow } from "next/navigation";
import { requireAdmin, setWorkspaceLimit, AdminError } from "@/lib/admin";

/** Change a workspace's monthly event limit. Bound to the workspace id. */
export async function setLimitAction(workspaceId, _prev, formData) {
  const admin = await requireAdmin();
  const raw = String(formData.get("limit") ?? "").replace(/[,_\s]/g, "");
  const limit = /^\d+$/.test(raw) ? Number(raw) : NaN;
  try {
    const result = await setWorkspaceLimit(admin, workspaceId, limit);
    revalidatePath("/dashboard/admin", "layout");
    return {
      error: "",
      done: result.monthlyEventLimit === 0 ? "Paused: new events are refused (within a minute)." : `Saved: ${result.monthlyEventLimit.toLocaleString("en-US")} a month.`,
    };
  } catch (error) {
    unstable_rethrow(error);
    if (error instanceof AdminError) return { error: error.message, done: "" };
    console.error("setWorkspaceLimit failed", error);
    return { error: "Couldn't save. Try again.", done: "" };
  }
}
