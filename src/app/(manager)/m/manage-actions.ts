"use server";

import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { managerAudit } from "@/lib/audit";
import { weekday, addDays } from "@/lib/attendance";
import { requireManager } from "@/lib/current-manager";
import { collections, isDuplicateKey, type EmployeeDoc, type LeaveDoc, type LeaveType, type RequestDoc } from "@/lib/mongodb";
import { hashPassword } from "@/lib/password";

const text = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const isDate = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v));
const isTime = (v: string) => /^([01]\d|2[0-3]):[0-5]\d$/.test(v);
const refresh = () => revalidatePath("/m", "layout");
const rid = (p: string) => `${p}${Date.now().toString(36)}${randomBytes(3).toString("hex")}`;
const LEAVE: Record<LeaveType, string> = { annual: "ลาพักร้อน", sick: "ลาป่วย", personal: "ลากิจ", other: "ลาอื่นๆ" };
const QUOTA: Record<LeaveType, number> = { annual: 6, sick: 30, personal: 3, other: 0 };

/** All actions return an error message, or "" on success. */
export async function createTask(f: FormData): Promise<string> {
  const me = await requireManager();
  const employee = text(f, "employee"), title = text(f, "title"), due = text(f, "dueDate"), priority = text(f, "priority");
  if (!title || title.length > 120) return "กรุณาระบุชื่องาน (ไม่เกิน 120 ตัวอักษร)";
  if (!isDate(due)) return "กรุณาเลือกวันที่กำหนดส่ง";
  if (!["low", "normal", "high", "urgent"].includes(priority)) return "ระดับความสำคัญไม่ถูกต้อง";
  const { employees, tasks } = await collections();
  if (!(await employees.findOne({ _id: employee, active: true }, { projection: { _id: 1 } }))) return "ไม่พบพนักงานคนนี้";
  const now = new Date().toISOString();
  await tasks.insertOne({ _id: rid("t"), title, description: text(f, "description").slice(0, 1000), employee, assignedBy: me.id, priority: priority as "low", dueDate: due, status: "todo", createdAt: now, updatedAt: now });
  await managerAudit(me, "task.create", title, "แอปมือถือ");
  refresh();
  return "";
}

export async function createLeaveFor(f: FormData): Promise<string> {
  const me = await requireManager();
  const employeeId = text(f, "employee"), type = text(f, "type") as LeaveType, start = text(f, "startDate"), end = text(f, "endDate");
  if (!(type in LEAVE)) return "ประเภทการลาไม่ถูกต้อง";
  if (!isDate(start) || !isDate(end)) return "กรุณาเลือกวันที่ให้ครบ";
  if (end < start) return "วันสิ้นสุดต้องไม่ก่อนวันเริ่ม";
  const { employees, leaves, holidays, settings } = await collections();
  const emp = await employees.findOne({ _id: employeeId, active: true });
  if (!emp) return "ไม่พบพนักงานคนนี้";
  const hol = new Set((await holidays.find({ _id: { $gte: start, $lte: end } }).toArray()).map((h) => h._id));
  let days = 0;
  for (let d = start; d <= end; d = addDays(d, 1)) if (weekday(d) !== emp.dayOff && !hol.has(d)) days++;
  if (days === 0) return "ช่วงวันที่เลือกเป็นวันหยุดทั้งหมด";
  const q = (await settings.findOne({ _id: "leaveQuota" }))?.[type];
  const quota = typeof q === "number" && q >= 0 ? q : QUOTA[type];
  if (quota > 0) {
    const y = start.slice(0, 4);
    const used = (await leaves.find({ employee: employeeId, type, status: { $in: ["approved", "pending"] }, startDate: { $gte: `${y}-01-01`, $lte: `${y}-12-31` } }).toArray()).reduce((s, l) => s + l.days, 0);
    if (used + days > quota) return `สิทธิ์${LEAVE[type]}ปีนี้เหลือ ${Math.max(0, quota - used)} วัน แต่ขอลา ${days} วัน`;
  }
  const overlap = await leaves.findOne({ employee: employeeId, status: { $in: ["pending", "approved"] }, startDate: { $lte: end }, endDate: { $gte: start } });
  if (overlap) return `ซ้อนกับใบลาที่มีอยู่แล้ว (${overlap.startDate} ถึง ${overlap.endDate})`;
  const now = new Date().toISOString();
  const approveNow = f.get("approveNow") === "on";
  const doc: LeaveDoc = { _id: rid("l"), employee: employeeId, type, startDate: start, endDate: end, days, reason: text(f, "reason").slice(0, 300), status: approveNow ? "approved" : "pending", createdAt: now, ...(approveNow ? { decidedBy: me.id, decidedAt: now } : {}) };
  await leaves.insertOne(doc);
  await managerAudit(me, "leave.create", employeeId, `${type} ${start} ถึง ${end} (${days} วัน)${approveNow ? " อนุมัติทันที" : ""} · แอปมือถือ`);
  refresh();
  return "";
}

export async function createAdvanceFor(f: FormData): Promise<string> {
  const me = await requireManager();
  const amount = Number(text(f, "amount"));
  const { employees, requests } = await collections();
  const emp = await employees.findOne({ _id: text(f, "employee"), active: true });
  if (!emp) return "ไม่พบพนักงานคนนี้";
  if (!Number.isFinite(amount) || amount <= 0) return "กรุณาระบุจำนวนเงินให้ถูกต้อง";
  if (amount > emp.salary + emp.positionAllowance) return "จำนวนเงินเกินรายได้ต่อเดือนของพนักงาน";
  const now = new Date().toISOString();
  const approveNow = f.get("approveNow") === "on";
  const doc: RequestDoc = { _id: rid("r"), employee: emp._id, kind: "advance", status: approveNow ? "approved" : "pending", createdAt: now, amount: Math.round(amount), note: text(f, "note").slice(0, 300), ...(approveNow ? { decidedBy: me.id, decidedAt: now } : {}) };
  await requests.insertOne(doc);
  await managerAudit(me, "request.create", emp._id, `advance${approveNow ? " (อนุมัติทันที)" : ""} · แอปมือถือ`);
  refresh();
  return "";
}

export async function saveHoliday(f: FormData): Promise<string> {
  const me = await requireManager();
  const date = text(f, "date"), name = text(f, "name");
  if (!isDate(date)) return "กรุณาเลือกวันที่";
  if (!name || name.length > 80) return "กรุณาระบุชื่อวันหยุด (ไม่เกิน 80 ตัวอักษร)";
  const { holidays } = await collections();
  await holidays.updateOne({ _id: date }, { $set: { name } }, { upsert: true });
  await managerAudit(me, "holiday.save", date, `${name} · แอปมือถือ`);
  refresh();
  return "";
}

export async function deleteHoliday(date: string): Promise<string> {
  const me = await requireManager();
  const { holidays } = await collections();
  if (!(await holidays.deleteOne({ _id: date })).deletedCount) return "ไม่พบวันหยุดนี้";
  await managerAudit(me, "holiday.delete", date, "แอปมือถือ");
  refresh();
  return "";
}

type Fields = Omit<EmployeeDoc, "_id" | "code" | "active" | "passwordHash">;
function parseEmployee(f: FormData): { error: string; fields?: undefined } | { error?: undefined; fields: Fields } {
  const prefix = text(f, "prefix"), firstName = text(f, "firstName"), lastName = text(f, "lastName"), position = text(f, "position");
  const salary = Number(text(f, "salary")), allowance = Number(text(f, "positionAllowance") || 0), dayOff = Number(text(f, "dayOff"));
  const startDate = text(f, "startDate"), shiftStart = text(f, "shiftStart"), shiftEnd = text(f, "shiftEnd");
  if (!prefix || !firstName || !lastName) return { error: "กรุณาระบุคำนำหน้า ชื่อ และนามสกุล" };
  if (!position) return { error: "กรุณาระบุตำแหน่ง" };
  if (!isDate(startDate)) return { error: "กรุณาเลือกวันเริ่มงาน" };
  if (!Number.isFinite(salary) || salary < 0 || !Number.isFinite(allowance) || allowance < 0) return { error: "เงินเดือนหรือค่าตำแหน่งไม่ถูกต้อง" };
  if (!Number.isInteger(dayOff) || dayOff < 0 || dayOff > 6) return { error: "วันหยุดประจำสัปดาห์ไม่ถูกต้อง" };
  if ((shiftStart && !isTime(shiftStart)) || (shiftEnd && !isTime(shiftEnd))) return { error: "เวลาทำงานไม่ถูกต้อง" };
  const fields = { prefix, firstName, lastName, nickname: text(f, "nickname"), position, branchId: text(f, "branchId"), startDate, salary, positionAllowance: allowance, phone: text(f, "phone").slice(0, 30), dayOff, ...(shiftStart && shiftEnd ? { shiftStart, shiftEnd } : {}) };
  return { fields };
}

export async function saveEmployee(f: FormData): Promise<string> {
  const me = await requireManager();
  const id = text(f, "id");
  const parsed = parseEmployee(f);
  if (parsed.error !== undefined) return parsed.error;
  const { employees, branches } = await collections();
  if (!(await branches.findOne({ _id: parsed.fields.branchId }))) return "กรุณาเลือกสาขา";
  if (id) {
    const unset = parsed.fields.shiftStart ? {} : { shiftStart: "", shiftEnd: "" };
    const r = await employees.updateOne({ _id: id }, { $set: { ...parsed.fields, active: f.get("active") === "on" }, ...(Object.keys(unset).length ? { $unset: unset } : {}) } as never);
    if (!r.matchedCount) return "ไม่พบพนักงาน";
    await managerAudit(me, "employee.update", id, "แอปมือถือ");
  } else {
    const code = text(f, "code").toUpperCase(), password = String(f.get("password") ?? "");
    if (!/^[A-Z0-9-]{3,20}$/.test(code)) return "รหัสพนักงานไม่ถูกต้อง (ใช้ A-Z, 0-9 และ - เท่านั้น)";
    if (password.length < 8) return "รหัสผ่านต้องยาวอย่างน้อย 8 ตัวอักษร";
    try {
      await employees.insertOne({ _id: `e${Date.now().toString(36)}`, code, active: true, ...parsed.fields, passwordHash: hashPassword(password), mustChangePassword: true } as EmployeeDoc);
    } catch (e) {
      if (isDuplicateKey(e)) return `รหัส ${code} ถูกใช้แล้ว`;
      throw e;
    }
    await managerAudit(me, "employee.create", code, "แอปมือถือ");
  }
  refresh();
  return "";
}

export async function saveWorkSettings(f: FormData): Promise<string> {
  const me = await requireManager();
  const shiftStart = text(f, "shiftStart"), shiftEnd = text(f, "shiftEnd");
  if (!isTime(shiftStart) || !isTime(shiftEnd) || shiftEnd <= shiftStart) return "เวลาเข้า-ออกงานไม่ถูกต้อง (เวลาออกต้องหลังเวลาเข้า)";
  const pct = Number(text(f, "advanceLimitPct"));
  if (!Number.isFinite(pct) || pct < 0 || pct > 100) return "วงเงินเบิกล่วงหน้าต้องอยู่ระหว่าง 0-100%";
  const { settings } = await collections();
  await settings.updateOne({ _id: "work" }, { $set: { shiftStart, shiftEnd, advanceLimitPct: pct } }, { upsert: true });
  await managerAudit(me, "settings.work", undefined, `${shiftStart}-${shiftEnd} · แอปมือถือ`);
  refresh();
  return "";
}

export async function saveLeaveQuota(f: FormData): Promise<string> {
  const me = await requireManager();
  const set: Record<string, number> = {};
  for (const k of Object.keys(LEAVE)) {
    const n = Number(text(f, k));
    if (!Number.isInteger(n) || n < 0 || n > 365) return "สิทธิ์วันลาต้องเป็นจำนวนเต็ม 0-365 (0 = ไม่จำกัด)";
    set[k] = n;
  }
  const { settings } = await collections();
  await settings.updateOne({ _id: "leaveQuota" }, { $set: set }, { upsert: true });
  await managerAudit(me, "settings.leaveQuota", undefined, "แอปมือถือ");
  refresh();
  return "";
}
