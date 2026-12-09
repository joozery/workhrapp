"use server";

import { revalidatePath } from "next/cache";
import { canSeePay, requireManager } from "@/lib/current-manager";
import { approvePayrollAs, closeMonthAs, reopenMonthAs, requestApprovalAs, saveAdjustmentAs } from "@/lib/manager-payroll-ops";

const refresh = () => revalidatePath("/m/payroll");
async function run(fn: (me: Awaited<ReturnType<typeof requireManager>>) => Promise<string>) {
  const me = await requireManager();
  if (!(await canSeePay(me.role))) return "ไม่มีสิทธิ์";
  const r = await fn(me);
  if (!r) refresh();
  return r;
}

export async function saveAdjustment(f: FormData): Promise<string> { return run((me) => saveAdjustmentAs(me, f)); }
export async function requestApproval(month: string): Promise<string> { return run((me) => requestApprovalAs(me, month)); }
export async function approvePayroll(month: string): Promise<string> { return run((me) => approvePayrollAs(me, month)); }
export async function closeMonth(month: string): Promise<string> { return run((me) => closeMonthAs(me, month)); }
export async function reopenMonth(month: string): Promise<string> { return run((me) => reopenMonthAs(me, month)); }
