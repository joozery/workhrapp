"use server";

import { revalidatePath } from "next/cache";
import { appAudit } from "@/lib/audit";
import { requireEmployee } from "@/lib/current-employee";
import { collections } from "@/lib/mongodb";

const PDPA_VERSION = "2026-12";

export async function acceptPdpa(): Promise<{ ok: true } | { ok: false; error: string }> {
  const me = await requireEmployee();
  const { employees } = await collections();
  await employees.updateOne({ _id: me._id }, { $set: { pdpaConsent: { version: PDPA_VERSION, at: new Date().toISOString() } } });
  await appAudit(me, "app.pdpa", undefined, PDPA_VERSION);
  revalidatePath("/home");
  return { ok: true };
}
