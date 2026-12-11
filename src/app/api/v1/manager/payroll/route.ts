import { type NextRequest } from "next/server";
import { apiManager, fail, ok } from "@/lib/api-auth";
import { todayBangkok } from "@/lib/attendance";
import { canSeePay } from "@/lib/current-manager";
import { getPayroll } from "@/lib/manager-payroll";
import { approvePayrollAs, closeMonthAs, reopenMonthAs, requestApprovalAs, saveAdjustmentAs } from "@/lib/manager-payroll-ops";
import { collections } from "@/lib/mongodb";

/** GET ?month=YYYY-MM → the month's payroll (same figures as /m/payroll). 403 when the executive hides pay from HR. */
export async function GET(request: NextRequest) {
  const me = await apiManager(request);
  if (!me) return fail("กรุณาเข้าสู่ระบบใหม่", 401);
  if (!(await canSeePay(me.role))) return fail("ผู้บริหารปิดสิทธิ์การมองเห็นข้อมูลเงินเดือนของ HR ไว้", 403);
  const cur = todayBangkok().slice(0, 7);
  const raw = request.nextUrl.searchParams.get("month") ?? "";
  const month = /^\d{4}-(0[1-9]|1[0-2])$/.test(raw) && raw <= cur ? raw : cur;
  const [{ rows, closed, noPunchData }, ap] = await Promise.all([getPayroll(month), collections().then((c) => c.settings.findOne({ _id: `payrollApproval:${month}` }))]);
  const net = Math.round(rows.reduce((s, r) => s + r.slip.net, 0) * 100) / 100;
  const gross = rows.reduce((s, r) => s + r.slip.totalEarnings, 0);
  const apr = ap as { approvedAt?: string; net?: number } | null;
  return ok({
    month, current: cur, role: me.role, closed: closed ? { at: closed.at, by: closed.by } : null, noPunchData, gross, net,
    approval: apr ? (apr.approvedAt && apr.net === net ? "approved" : apr.approvedAt ? "stale" : "requested") : "none",
    rows: rows.map((r) => ({
      id: r.employeeId, code: r.code, name: r.name, branch: r.branch, absentDays: r.absentDays, autoAbsentDays: r.autoAbsentDays, defaultDiligence: r.defaultDiligence ?? 0, net: r.slip.net,
      earnings: r.slip.earnings.filter((x) => x.amount), deductions: r.slip.deductions.filter((x) => x.amount),
      adjustment: r.adjustment ? { commission: r.adjustment.commission, diligence: r.adjustment.diligence ?? 0, bonus: r.adjustment.bonus ?? 0, otherEarnings: r.adjustment.otherEarnings, tax: r.adjustment.tax ?? 0, otherDeductions: r.adjustment.otherDeductions, absentDays: r.adjustment.absentDays ?? null, note: r.adjustment.note } : null,
    })),
  });
}

/** POST { action: "adjust"|"request"|"approve"|"close"|"reopen", month, ...adjustment fields (employee, commission, diligence, bonus, otherEarnings, tax, otherDeductions, absentDays, note) } */
export async function POST(request: NextRequest) {
  const me = await apiManager(request);
  if (!me) return fail("กรุณาเข้าสู่ระบบใหม่", 401);
  if (!(await canSeePay(me.role))) return fail("ไม่มีสิทธิ์", 403);
  const b = await request.json().catch(() => ({}));
  const month = String(b.month ?? "");
  const via = "แอป Flutter";
  let error: string;
  if (b.action === "adjust") {
    const f = new FormData();
    for (const k of ["month", "employee", "commission", "diligence", "bonus", "otherEarnings", "tax", "otherDeductions", "absentDays", "note"]) f.set(k, String(b[k] ?? ""));
    error = await saveAdjustmentAs(me, f, via);
  } else if (b.action === "request") error = await requestApprovalAs(me, month, via);
  else if (b.action === "approve") error = await approvePayrollAs(me, month, via);
  else if (b.action === "close") error = await closeMonthAs(me, month, via);
  else if (b.action === "reopen") error = await reopenMonthAs(me, month, via);
  else return fail("ข้อมูลไม่ถูกต้อง");
  return error ? fail(error, 409) : ok({ ok: true });
}
