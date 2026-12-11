import "server-only";
import { monthRecords, summarize, todayBangkok } from "./attendance";
import { canSeePay } from "./current-manager";
import { getLeaveQuota } from "./leave-quota";
import { fullName, SAFE } from "./manager-data";
import { collections } from "./mongodb";

type Role = "hr" | "executive";
const LEAVE_NAME = { sick: "ลาป่วย", personal: "ลากิจ", other: "ลาอื่นๆ", annual: "ลาพักร้อน" } as const;

/** The rest of the dashboard overview: headcount by branch, payroll base, rule alerts (late / absent / stale requests) and leave allowance running out. */
export async function overviewExtra(role: Role) {
  const today = todayBangkok();
  const ym = today.slice(0, 7), year = today.slice(0, 4);
  const { employees, branches, punches, leaves, holidays, requests, settings } = await collections();
  const [staff, branchList, punchRows, monthLeaves, yearLeaves, holidayRows, work, quota, seesPay] = await Promise.all([
    employees.find({ active: true }, { projection: SAFE }).toArray(),
    branches.find().sort({ _id: 1 }).toArray(),
    punches.find({ date: { $gte: `${ym}-01`, $lte: today } }).toArray(),
    leaves.find({ status: "approved", startDate: { $lte: `${ym}-31` }, endDate: { $gte: `${ym}-01` } }).toArray(),
    leaves.find({ status: "approved", startDate: { $gte: `${year}-01-01`, $lte: `${year}-12-31` } }, { projection: { employee: 1, type: 1, days: 1 } }).toArray(),
    holidays.find({ _id: { $gte: `${ym}-01`, $lte: `${ym}-31` } }).toArray(),
    settings.findOne({ _id: "work" }),
    getLeaveQuota(),
    canSeePay(role),
  ]);
  const num = (k: string, d: number) => (typeof work?.[k] === "number" ? (work[k] as number) : d);
  const lateAlert = num("lateAlert", 3), absentAlert = num("absentAlert", 2), staleDays = num("staleDays", 3);
  const shift = typeof work?.shiftStart === "string" ? work.shiftStart : "08:30";
  const hol = new Set(holidayRows.map((h) => h._id));

  const alerts: { id: string; tone: "warning" | "danger"; title: string; detail: string }[] = [];
  if (lateAlert > 0 || absentAlert > 0) {
    for (const e of staff) {
      const s = summarize(monthRecords(e, ym, today, punchRows.filter((p) => p.employee === e._id), monthLeaves.filter((l) => l.employee === e._id), hol, e.shiftStart ?? shift));
      if (lateAlert > 0 && s.late >= lateAlert) alerts.push({ id: `late-${e._id}`, tone: "warning", title: fullName(e), detail: `มาสาย ${s.late} ครั้งในเดือนนี้ (รวม ${s.lateMinutes} นาที)` });
      if (absentAlert > 0 && s.absent >= absentAlert) alerts.push({ id: `absent-${e._id}`, tone: "danger", title: fullName(e), detail: `ขาดงาน/ไม่พบการลงเวลา ${s.absent} วันในเดือนนี้` });
    }
  }
  if (staleDays > 0) {
    const cutoff = new Date(Date.now() - staleDays * 86400_000).toISOString();
    const [l, q] = await Promise.all([leaves.countDocuments({ status: "pending", createdAt: { $lt: cutoff } }), requests.countDocuments({ status: "pending", createdAt: { $lt: cutoff } })]);
    if (l > 0) alerts.push({ id: "stale-leave", tone: "warning", title: `ใบลาค้างอนุมัติ ${l} ใบ`, detail: `เกิน ${staleDays} วันแล้ว` });
    if (q > 0) alerts.push({ id: "stale-req", tone: "warning", title: `คำขอค้างอนุมัติ ${q} รายการ`, detail: `เกิน ${staleDays} วันแล้ว` });
  }
  alerts.sort((a, b) => Number(b.tone === "danger") - Number(a.tone === "danger"));

  const used = new Map<string, number>();
  for (const l of yearLeaves) used.set(`${l.employee}|${l.type}`, (used.get(`${l.employee}|${l.type}`) ?? 0) + l.days);
  const leaveAlerts: { id: string; name: string; type: string; used: number; quota: number; remaining: number; out: boolean }[] = [];
  for (const e of staff) {
    for (const type of ["sick", "personal", "other"] as const) {
      const q = quota[type];
      if (q === 0) continue;
      const u = used.get(`${e._id}|${type}`) ?? 0, remaining = Math.max(0, q - u);
      if (remaining === 0 || remaining <= 1 || remaining / q <= 0.2) leaveAlerts.push({ id: `${e._id}|${type}`, name: fullName(e), type: LEAVE_NAME[type], used: u, quota: q, remaining, out: remaining === 0 });
    }
  }
  leaveAlerts.sort((a, b) => Number(b.out) - Number(a.out) || a.remaining - b.remaining);

  return {
    headcount: { total: staff.length, branches: branchList.map((b) => ({ id: b._id, name: b.name, count: staff.filter((e) => e.branchId === b._id).length })) },
    ...(seesPay ? { payrollBase: staff.reduce((s, e) => s + e.salary + e.positionAllowance, 0) } : {}),
    alerts, leaveAlerts,
  };
}
