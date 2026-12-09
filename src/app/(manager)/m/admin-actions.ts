"use server";

import { attachProofAs, deleteUserAs, saveBranchAs, saveUserAs } from "@/lib/manager-admin-ops";
import { savePermissionsAs } from "@/lib/manager-settings-ops";
import { resetEmployeePasswordAs } from "@/lib/manager-create";
import { revalidatePath } from "next/cache";
import { requireManager } from "@/lib/current-manager";

const text = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const refresh = () => revalidatePath("/m", "layout");

export async function saveBranch(f: FormData): Promise<string> {
  const r = await saveBranchAs(await requireManager(), f);
  if (!r) refresh();
  return r;
}

/** Executives only: whether HR sees pay figures. */
export async function savePermissions(f: FormData): Promise<string> {
  const r = await savePermissionsAs(await requireManager(), f.get("hrSeesSalary") === "on");
  if (!r) refresh();
  return r;
}

export async function saveUser(f: FormData): Promise<string> {
  const r = await saveUserAs(await requireManager(), f);
  if (!r) refresh();
  return r;
}

export async function deleteUser(id: string): Promise<string> {
  const r = await deleteUserAs(await requireManager(), id);
  if (!r) refresh();
  return r;
}

export async function resetEmployeePassword(f: FormData): Promise<string> {
  const me = await requireManager();
  const r = await resetEmployeePasswordAs(me, text(f, "id"), String(f.get("password") ?? ""));
  if (!r) refresh();
  return r;
}

/** Bank transfer slip for an approved cash advance; the employee can open it in the app. */
export async function attachProof(f: FormData): Promise<string> {
  const r = await attachProofAs(await requireManager(), f);
  if (!r) refresh();
  return r;
}
