"use server";

import { revalidatePath } from "next/cache";
import { requireManager } from "@/lib/current-manager";
import { resetDocumentsAs, saveDocumentsAs } from "@/lib/manager-docs-ops";

export async function saveDocuments(f: FormData): Promise<string> {
  const r = await saveDocumentsAs(await requireManager(), f);
  if (!r) revalidatePath("/m/documents");
  return r;
}

/** Central: back to the built-in wording. With a branch: that branch goes back to the central template. */
export async function resetDocuments(branchId = ""): Promise<string> {
  const r = await resetDocumentsAs(await requireManager(), branchId);
  if (!r) revalidatePath("/m/documents");
  return r;
}
