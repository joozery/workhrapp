import { type NextRequest } from "next/server";
import { apiEmployee, fail, ok } from "@/lib/api-auth";
import { addDays, todayBangkok, workingDays } from "@/lib/attendance";
import { appAudit } from "@/lib/audit";
import { getLeaveQuota, leaveUsed } from "@/lib/leave-quota";
import { collections, type LeaveType } from "@/lib/mongodb";

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const TYPES: LeaveType[] = ["annual", "sick", "personal", "other"];
const validDate = (d: string) => DATE.test(d) && !Number.isNaN(Date.parse(`${d}T00:00:00Z`)) && addDays(d, 0) === d;

export async function GET(request: NextRequest) {
  const me = await apiEmployee(request);
  if (!me) return fail("unauthorized", 401);
  const { leaves } = await collections();
  const year = todayBangkok().slice(0, 4);
  const [rows, quota, used] = await Promise.all([
    leaves.find({ employee: me._id }).sort({ createdAt: -1 }).limit(50).toArray(),
    getLeaveQuota(), leaveUsed(me._id, year),
  ]);
  return ok({
    quota: TYPES.map(t => ({ type: t, quota: quota[t], used: used[t] })),
    leaves: rows.map(l => ({ id: l._id, type: l.type, startDate: l.startDate, endDate: l.endDate, days: l.days, reason: l.reason, status: l.status, createdAt: l.createdAt })),
  });
}

export async function POST(request: NextRequest) {
  const me = await apiEmployee(request);
  if (!me) return fail("unauthorized", 401);
  if (me.mustChangePassword) return fail("กรุณาเปลี่ยนรหัสผ่านก่อน", 403);
  const b = await request.json().catch(() => ({}));
  const type = String(b.type ?? ""), startDate = String(b.startDate ?? ""), endDate = String(b.endDate ?? "");
  const reason = String(b.reason ?? "").trim().slice(0, 300);
  if (!TYPES.includes(type as LeaveType)) return fail("ประเภทการลาไม่ถูกต้อง");
  if (!validDate(startDate) || !validDate(endDate)) return fail("วันที่ไม่ถูกต้อง");
  if (endDate < startDate) return fail("วันสิ้นสุดต้องไม่ก่อนวันเริ่มลา");
  const today = todayBangkok();
  if (startDate < addDays(today, type === "sick" ? -7 : 0)) return fail(type === "sick" ? "ย้อนหลังได้ไม่เกิน 7 วัน" : "ไม่สามารถลาย้อนหลังได้");
  if (endDate > addDays(today, 366)) return fail("ล่วงหน้าได้ไม่เกิน 1 ปี");
  if (reason.length < 2) return fail("กรุณาระบุเหตุผล");

  const { leaves, holidays } = await collections();
  const hol = await holidays.find({ _id: { $gte: startDate, $lte: endDate } }, { projection: { _id: 1 } }).toArray();
  const days = workingDays(me.dayOff, startDate, endDate, new Set(hol.map(h => h._id)));
  if (days === 0) return fail("ช่วงที่เลือกเป็นวันหยุดทั้งหมด");
  const quota = (await getLeaveQuota())[type as LeaveType];
  if (quota > 0) {
    const used = (await leaveUsed(me._id, startDate.slice(0, 4)))[type as LeaveType];
    if (used + days > quota) return fail(`สิทธิ์ลาประเภทนี้เหลือ ${Math.max(0, quota - used)} วัน แต่ขอลา ${days} วัน`);
  }
  if ((await leaves.find({ employee: me._id, status: { $in: ["pending", "approved"] }, endDate: { $gte: startDate }, startDate: { $lte: endDate } }).limit(1).toArray()).length) return fail("มีใบลาที่ทับซ้อนกับช่วงนี้อยู่แล้ว");
  if ((await leaves.countDocuments({ employee: me._id, status: "pending" })) >= 5) return fail("มีใบลารออนุมัติหลายรายการแล้ว");
  await leaves.insertOne({ _id: `lv-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, employee: me._id, type: type as LeaveType, startDate, endDate, days, reason, status: "pending", createdAt: new Date().toISOString() });
  await appAudit(me, "app.leave");
  return ok({ ok: true, days });
}
