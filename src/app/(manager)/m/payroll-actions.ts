"use server";

import { revalidatePath } from "next/cache";
import { managerAudit } from "@/lib/audit";
import { todayBangkok } from "@/lib/attendance";
import { requireManager, canSeePay } from "@/lib/current-manager";
import { getPayroll } from "@/lib/manager-payroll";
import { collections } from "@/lib/mongodb";

const isMonth = (m: string) => /^\d{4}-(0[1-9]|1[0-2])$/.test(m);
const money = (v: FormDataEntryValue | null) => { const n = Number(String(v ?? "").trim() || 0); return Number.isFinite(n) && n >= 0 && n <= 10_000_000 ? Math.round(n * 100) / 100 : NaN; };
const round2 = (n: number) => Math.round(n * 100) / 100;
const approvalId = (m: string) => `payrollApproval:${m}`;
type Approval = { net: number; approvedAt?: string };
const refresh = () => revalidatePath("/m/payroll");
async function guard() { const me = await requireManager(); return (await canSeePay(me.role)) ? me : null; }

export async function saveAdjustment(f: FormData): Promise<string> {
  const me = await guard(); if (!me) return "ไม่มีสิทธิ์";
  const month = String(f.get("month") ?? ""), employee = String(f.get("employee") ?? "");
  if (!isMonth(month)) return "เดือนไม่ถูกต้อง";
  const { employees, adjustments, runs } = await collections();
  if (await runs.findOne({ _id: month }, { projection: { _id: 1 } })) return "งวดนี้ปิดแล้ว แก้ไขไม่ได้";
  if (!(await employees.findOne({ _id: employee }, { projection: { _id: 1 } }))) return "ไม่พบพนักงาน";
  const v = ["commission", "otherEarnings", "otherDeductions", "bonus", "diligence", "tax"].map((k) => money(f.get(k)));
  if (v.some(Number.isNaN)) return "จำนวนเงินไม่ถูกต้อง";
  const [commission, otherEarnings, otherDeductions, bonus, diligence, tax] = v;
  const raw = String(f.get("absentDays") ?? "").trim();
  let absentDays: number | undefined;
  if (raw !== "") { absentDays = Number(raw); if (!Number.isInteger(absentDays) || absentDays < 0 || absentDays > 31) return "จำนวนวันขาดต้องเป็นจำนวนเต็ม 0-31"; }
  await adjustments.updateOne({ _id: `${month}|${employee}` }, {
    $set: { month, employee, commission, otherEarnings, otherDeductions, bonus, diligence, tax, note: String(f.get("note") ?? "").trim().slice(0, 300), updatedBy: me.id, updatedAt: new Date().toISOString(), ...(absentDays !== undefined ? { absentDays } : {}) },
    ...(absentDays === undefined ? { $unset: { absentDays: "" } } : {}),
  }, { upsert: true });
  await managerAudit(me, "payroll.adjust", `${month}|${employee}`, "แอปมือถือ");
  refresh();
  return "";
}

export async function requestApproval(month: string): Promise<string> {
  const me = await guard(); if (!me) return "ไม่มีสิทธิ์";
  if (!isMonth(month)) return "เดือนไม่ถูกต้อง";
  const { rows, closed } = await getPayroll(month);
  if (closed) return "งวดนี้ปิดไปแล้ว";
  if (!rows.length) return "ไม่มีพนักงานในงวดนี้";
  const net = round2(rows.reduce((s, r) => s + r.slip.net, 0));
  await (await collections()).settings.replaceOne({ _id: approvalId(month) }, { _id: approvalId(month), net, requestedBy: me.id, requestedAt: new Date().toISOString() }, { upsert: true });
  await managerAudit(me, "payroll.request", month, `สุทธิรวม ${net} · แอปมือถือ`);
  refresh();
  return "";
}

export async function approvePayroll(month: string): Promise<string> {
  const me = await guard(); if (!me) return "ไม่มีสิทธิ์";
  if (me.role !== "executive") return "เฉพาะผู้บริหารเท่านั้น";
  if (!isMonth(month)) return "เดือนไม่ถูกต้อง";
  const { rows, closed } = await getPayroll(month);
  if (closed) return "งวดนี้ปิดไปแล้ว";
  const net = round2(rows.reduce((s, r) => s + r.slip.net, 0)), now = new Date().toISOString();
  await (await collections()).settings.replaceOne({ _id: approvalId(month) }, { _id: approvalId(month), net, requestedBy: me.id, requestedAt: now, approvedBy: me.id, approvedAt: now }, { upsert: true });
  await managerAudit(me, "payroll.approve", month, `สุทธิรวม ${net} · แอปมือถือ`);
  refresh();
  return "";
}

export async function closeMonth(month: string): Promise<string> {
  const me = await guard(); if (!me) return "ไม่มีสิทธิ์";
  if (!isMonth(month)) return "เดือนไม่ถูกต้อง";
  if (month > todayBangkok().slice(0, 7)) return "ยังปิดงวดล่วงหน้าไม่ได้";
  const { runs, settings } = await collections();
  const { rows, closed } = await getPayroll(month);
  if (closed) return "งวดนี้ปิดไปแล้ว";
  if (!rows.length) return "ไม่มีพนักงานในงวดนี้";
  if (me.role !== "executive") {
    const ap = (await settings.findOne({ _id: approvalId(month) })) as Approval | null;
    if (!ap?.approvedAt) return "ต้องได้รับอนุมัติจากผู้บริหารก่อนปิดงวด";
    if (round2(rows.reduce((s, r) => s + r.slip.net, 0)) !== ap.net) return "ตัวเลขเปลี่ยนไปหลังอนุมัติ กรุณาส่งขออนุมัติใหม่";
  }
  try {
    await runs.insertOne({ _id: month, closedAt: new Date().toISOString(), closedBy: me.id, payslips: rows.map((r) => ({ employee: r.employeeId, code: r.code, name: r.name, branch: r.branch, absentDays: r.absentDays, slip: r.slip })) });
  } catch (e) { if ((e as { code?: number }).code === 11000) return "งวดนี้ปิดไปแล้ว"; throw e; }
  await settings.deleteOne({ _id: approvalId(month) });
  await managerAudit(me, "payroll.close", month, "แอปมือถือ");
  refresh();
  return "";
}

export async function reopenMonth(month: string): Promise<string> {
  const me = await guard(); if (!me) return "ไม่มีสิทธิ์";
  if (me.role !== "executive") return "เฉพาะผู้บริหารเท่านั้น";
  if (!isMonth(month)) return "เดือนไม่ถูกต้อง";
  await (await collections()).runs.deleteOne({ _id: month });
  await managerAudit(me, "payroll.reopen", month, "แอปมือถือ");
  refresh();
  return "";
}
