"use server";

import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { managerAudit } from "@/lib/audit";
import { weekday, addDays } from "@/lib/attendance";
import { requireManager } from "@/lib/current-manager";
import { collections, isDuplicateKey, type EmployeeDoc, type LeaveDoc, type LeaveType, type RequestDoc } from "@/lib/mongodb";
import { createAdvanceForAs, createLeaveForAs, createTaskAs } from "@/lib/manager-create";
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
  const r = await createTaskAs(me, f);
  if (!r) refresh();
  return r;
}

export async function createLeaveFor(f: FormData): Promise<string> {
  const me = await requireManager();
  const r = await createLeaveForAs(me, f);
  if (!r) refresh();
  return r;
}

export async function createAdvanceFor(f: FormData): Promise<string> {
  const me = await requireManager();
  const r = await createAdvanceForAs(me, f);
  if (!r) refresh();
  return r;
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
