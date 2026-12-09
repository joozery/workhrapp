"use server";

import { revalidatePath } from "next/cache";
import { managerAudit } from "@/lib/audit";
import { requireManager } from "@/lib/current-manager";
import { collections, type LeaveType } from "@/lib/mongodb";
import { saveLeaveQuotaAs, saveWorkSettingsAs } from "@/lib/manager-settings-ops";
import { saveEmployeeAs, createAdvanceForAs, createLeaveForAs, createTaskAs } from "@/lib/manager-create";

const text = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const isDate = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v));
const refresh = () => revalidatePath("/m", "layout");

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
  const r = await saveWorkSettingsAs(await requireManager(), f);
  if (!r) refresh();
  return r;
}

export async function saveLeaveQuota(f: FormData): Promise<string> {
  const r = await saveLeaveQuotaAs(await requireManager(), f);
  if (!r) refresh();
  return r;
}
