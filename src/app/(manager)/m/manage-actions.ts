"use server";

import { revalidatePath } from "next/cache";
import { managerAudit } from "@/lib/audit";
import { requireManager } from "@/lib/current-manager";
import { collections, type LeaveType } from "@/lib/mongodb";
import { saveEmployeeAs, createAdvanceForAs, createLeaveForAs, createTaskAs } from "@/lib/manager-create";

const text = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const isDate = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v));
const isTime = (v: string) => /^([01]\d|2[0-3]):[0-5]\d$/.test(v);
const refresh = () => revalidatePath("/m", "layout");
const LEAVE: Record<LeaveType, string> = { annual: "ลาพักร้อน", sick: "ลาป่วย", personal: "ลากิจ", other: "ลาอื่นๆ" };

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

export async function saveEmployee(f: FormData): Promise<string> {
  const me = await requireManager();
  const r = await saveEmployeeAs(me, f);
  if (!r) refresh();
  return r;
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
