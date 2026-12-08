"use server";

import { revalidatePath } from "next/cache";
import { addDays, todayBangkok, workingDays } from "@/lib/attendance";
import { appAudit } from "@/lib/audit";
import { requireEmployee } from "@/lib/current-employee";
import { getLeaveQuota, leaveUsed } from "@/lib/leave-quota";
import { collections, type LeaveType } from "@/lib/mongodb";
import { uploadFile, type StoredFile } from "@/lib/storage";

export type FormResult = { ok: true } | { ok: false; error: string };
const fail = (error: string): FormResult => ({ ok: false, error });
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const LEAVE_TYPES: LeaveType[] = ["annual", "sick", "personal", "other"];
const MAX_PENDING = 5;


const newId = (prefix: string) => `${prefix}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
const validDate = (d: string) => DATE.test(d) && !Number.isNaN(Date.parse(`${d}T00:00:00Z`)) && addDays(d, 0) === d;

/** FormData: type, startDate, endDate, reason and an optional `file` (medical certificate: JPG/PNG/WebP/PDF up to 4 MB). */
export async function submitLeave(formData: FormData): Promise<FormResult> {
  const me = await requireEmployee();
  const field = (k: string) => String(formData.get(k) ?? "");
  const type = field("type"), startDate = field("startDate"), endDate = field("endDate");
  const reason = field("reason").trim().slice(0, 300);
  const file = formData.get("file");
  if (!LEAVE_TYPES.includes(type as LeaveType)) return fail("ประเภทการลาไม่ถูกต้อง");
  if (!validDate(startDate) || !validDate(endDate)) return fail("วันที่ไม่ถูกต้อง");
  if (endDate < startDate) return fail("วันสิ้นสุดต้องไม่ก่อนวันเริ่มลา");
  const today = todayBangkok();
  // Sick leave may be filed after the fact (a few days back); other types must start today or later.
  if (startDate < addDays(today, type === "sick" ? -7 : 0)) return fail(type === "sick" ? "ย้อนหลังได้ไม่เกิน 7 วัน" : "ไม่สามารถลาย้อนหลังได้");
  if (endDate > addDays(today, 366)) return fail("ล่วงหน้าได้ไม่เกิน 1 ปี");
  if (reason.length < 2) return fail("กรุณาระบุเหตุผล");

  const { leaves, holidays } = await collections();
  const holidayRows = await holidays.find({ _id: { $gte: startDate, $lte: endDate } }, { projection: { _id: 1 } }).toArray();
  const days = workingDays(me.dayOff, startDate, endDate, new Set(holidayRows.map((h) => h._id)));
  if (days === 0) return fail("ช่วงที่เลือกเป็นวันหยุดประจำสัปดาห์หรือวันหยุดบริษัททั้งหมด");

  // Yearly entitlement set by HR in the dashboard (0 = unlimited); pending requests count too.
  const quota = (await getLeaveQuota())[type as LeaveType];
  if (quota > 0) {
    const used = (await leaveUsed(me._id, startDate.slice(0, 4)))[type as LeaveType];
    if (used + days > quota) return fail(`สิทธิ์ลาประเภทนี้ปีนี้เหลือ ${Math.max(0, quota - used)} วัน แต่ขอลา ${days} วัน`);
  }
  const open = await leaves.find({ employee: me._id, status: { $in: ["pending", "approved"] }, endDate: { $gte: startDate }, startDate: { $lte: endDate } }, { projection: { _id: 1 } }).limit(1).toArray();
  if (open.length) return fail("มีใบลาที่ทับซ้อนกับช่วงนี้อยู่แล้ว");
  if ((await leaves.countDocuments({ employee: me._id, status: "pending" })) >= MAX_PENDING) return fail("มีใบลารออนุมัติหลายรายการแล้ว กรุณารอการพิจารณา");

  let attachment: StoredFile | undefined;
  if (file instanceof File && file.size > 0) {
    try { attachment = await uploadFile(`leave/${me._id}`, file); } catch (error) { return fail(error instanceof Error ? error.message : "อัปโหลดไฟล์ไม่สำเร็จ"); }
  }
  await leaves.insertOne({ _id: newId("lv"), employee: me._id, type: type as LeaveType, startDate, endDate, days, reason, status: "pending", createdAt: new Date().toISOString(), ...(attachment ? { attachment } : {}) });
  revalidatePath("/requests");
  await appAudit(me, "app.leave");
  return { ok: true };
}

export async function submitAdvance(input: { amount: number; note: string }): Promise<FormResult> {
  const me = await requireEmployee();
  const amount = Number(input.amount);
  const note = String(input.note ?? "").trim().slice(0, 300);
  if (!Number.isInteger(amount) || amount < 100) return fail("จำนวนเงินต้องเป็นจำนวนเต็มตั้งแต่ 100 บาทขึ้นไป");
  if (amount > me.salary) return fail("ขอเบิกได้ไม่เกินเงินเดือนของคุณ");

  const { requests, settings } = await collections();
  const pct = await settings.findOne({ _id: "work" }).then((d) => (typeof d?.advanceLimitPct === "number" ? d.advanceLimitPct : 50));
  const month = todayBangkok().slice(0, 7);
  const monthRows = await requests.find({ employee: me._id, kind: "advance", status: { $in: ["pending", "approved"] }, createdAt: { $gte: `${month}-01`, $lt: `${month}-32` } }, { projection: { amount: 1 } }).toArray();
  const room = Math.max(0, Math.floor((me.salary * pct) / 100) - monthRows.reduce((s, r) => s + (r.amount ?? 0), 0));
  if (amount > room) return fail(`เกินวงเงินเบิกล่วงหน้าของเดือนนี้ (เหลือ ${room.toLocaleString("th-TH")} บาท)`);
  const pending = await requests.find({ employee: me._id, kind: "advance", status: "pending" }, { projection: { amount: 1 } }).toArray();
  if (pending.length >= 3) return fail("มีคำขอเบิกรออนุมัติอยู่แล้ว กรุณารอการพิจารณา");
  if (pending.reduce((s, r) => s + (r.amount ?? 0), 0) + amount > me.salary) return fail("ยอดรออนุมัติรวมเกินเงินเดือน");

  await requests.insertOne({ _id: newId("rq"), employee: me._id, kind: "advance", status: "pending", createdAt: new Date().toISOString(), amount, note });
  revalidatePath("/requests");
  await appAudit(me, "app.advance");
  return { ok: true };
}

export async function submitCertificate(input: { certKind: string; purpose: string }): Promise<FormResult> {
  const me = await requireEmployee();
  if (input.certKind !== "work" && input.certKind !== "salary") return fail("ประเภทหนังสือไม่ถูกต้อง");
  const purpose = String(input.purpose ?? "").trim().slice(0, 200);
  if (purpose.length < 2) return fail("กรุณาระบุวัตถุประสงค์");
  const { requests } = await collections();
  if (await requests.countDocuments({ employee: me._id, kind: "certificate", certKind: input.certKind, status: "pending" })) return fail("มีคำขอหนังสือประเภทนี้รออนุมัติอยู่แล้ว");
  await requests.insertOne({ _id: newId("rq"), employee: me._id, kind: "certificate", status: "pending", createdAt: new Date().toISOString(), certKind: input.certKind, purpose });
  revalidatePath("/documents");
  await appAudit(me, "app.certificate");
  return { ok: true };
}

export async function submitSlipRequest(input: { month: string }): Promise<FormResult> {
  const me = await requireEmployee();
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(input.month) || input.month >= todayBangkok().slice(0, 7)) return fail("เดือนไม่ถูกต้อง");
  const { requests } = await collections();
  if (await requests.countDocuments({ employee: me._id, kind: "slip", month: input.month, status: { $in: ["pending", "approved"] } })) return fail("เคยขอสลิปเดือนนี้แล้ว");
  await requests.insertOne({ _id: newId("rq"), employee: me._id, kind: "slip", status: "pending", createdAt: new Date().toISOString(), month: input.month });
  revalidatePath("/documents");
  await appAudit(me, "app.slip");
  return { ok: true };
}

/** Overtime request: whole or half hours, for a day within the last 14 days up to 30 days ahead. Paid in the month of `otDate` once approved. */
export async function submitOt(input: { date: string; hours: number; reason: string }): Promise<FormResult> {
  const me = await requireEmployee();
  const { date } = input;
  const hours = Number(input.hours);
  const note = String(input.reason ?? "").trim().slice(0, 300);
  if (!validDate(date)) return fail("วันที่ไม่ถูกต้อง");
  if (!Number.isFinite(hours) || hours < 0.5 || hours > 12 || (hours * 2) % 1 !== 0) return fail("จำนวนชั่วโมงต้องอยู่ระหว่าง 0.5-12 (ทีละครึ่งชั่วโมง)");
  const today = todayBangkok();
  if (date < addDays(today, -14)) return fail("ขอ OT ย้อนหลังได้ไม่เกิน 14 วัน");
  if (date > addDays(today, 30)) return fail("ขอ OT ล่วงหน้าได้ไม่เกิน 30 วัน");
  if (note.length < 2) return fail("กรุณาระบุงานที่ทำ");

  const { requests } = await collections();
  if (await requests.countDocuments({ employee: me._id, kind: "ot", otDate: date, status: { $in: ["pending", "approved"] } })) return fail("มีคำขอ OT ของวันนี้อยู่แล้ว");
  if ((await requests.countDocuments({ employee: me._id, kind: "ot", status: "pending" })) >= MAX_PENDING) return fail("มีคำขอ OT รออนุมัติหลายรายการแล้ว กรุณารอการพิจารณา");

  await requests.insertOne({ _id: newId("rq"), employee: me._id, kind: "ot", status: "pending", createdAt: new Date().toISOString(), otDate: date, otHours: hours, note });
  revalidatePath("/requests");
  await appAudit(me, "app.ot");
  return { ok: true };
}

const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;

/** Ask HR to correct a day's punch (forgot to scan, wrong time). Within the last 30 days; HR applies it on approval. */
export async function submitPunchFix(input: { date: string; checkIn: string; checkOut: string; reason: string }): Promise<FormResult> {
  const me = await requireEmployee();
  const { date, checkIn, checkOut } = input;
  const note = String(input.reason ?? "").trim().slice(0, 300);
  const today = todayBangkok();
  if (!validDate(date) || date > today || date < addDays(today, -30)) return fail("แก้ไขเวลาย้อนหลังได้ไม่เกิน 30 วัน");
  if (!HHMM.test(checkIn) || (checkOut && (!HHMM.test(checkOut) || checkOut <= checkIn))) return fail("เวลาไม่ถูกต้อง (เวลาออกต้องหลังเวลาเข้า)");
  if (note.length < 2) return fail("กรุณาระบุเหตุผล");
  const { requests } = await collections();
  if (await requests.countDocuments({ employee: me._id, kind: "punch", fixDate: date, status: "pending" })) return fail("มีคำขอแก้ไขเวลาของวันนี้รออนุมัติอยู่แล้ว");
  if ((await requests.countDocuments({ employee: me._id, kind: "punch", status: "pending" })) >= MAX_PENDING) return fail("มีคำขอรออนุมัติหลายรายการแล้ว กรุณารอการพิจารณา");
  await requests.insertOne({ _id: newId("rq"), employee: me._id, kind: "punch", status: "pending", createdAt: new Date().toISOString(), fixDate: date, fixIn: checkIn, ...(checkOut ? { fixOut: checkOut } : {}), note });
  revalidatePath("/requests");
  await appAudit(me, "app.punchfix");
  return { ok: true };
}
