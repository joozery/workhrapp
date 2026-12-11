import { type NextRequest } from "next/server";
import { apiManager, fail, ok } from "@/lib/api-auth";
import { monthRecords, summarize, todayBangkok } from "@/lib/attendance";
import { canSeePay } from "@/lib/current-manager";
import { fullName } from "@/lib/manager-data";
import { collections } from "@/lib/mongodb";
import { tenure, tenureText } from "@/lib/tenure";

/** GET → one employee's profile, this month's attendance summary, leave used this year, open tasks and the last 14 days (same data as /m/employees/[id]). Salary only if the role may see pay. */
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const me = await apiManager(request);
  if (!me) return fail("กรุณาเข้าสู่ระบบใหม่", 401);
  const { id } = await params;
  const { employees, branches, punches, leaves, holidays, tasks, settings } = await collections();
  const e = await employees.findOne({ _id: id }, { projection: { passwordHash: 0, documents: 0 } });
  if (!e) return fail("ไม่พบพนักงาน", 404);
  const today = todayBangkok();
  const ym = today.slice(0, 7);
  const [branch, punchRows, leaveRows, holidayRows, work, taskRows, yearLeaves, seesPay] = await Promise.all([
    branches.findOne({ _id: e.branchId }),
    punches.find({ employee: id, date: { $gte: `${ym}-01`, $lte: `${ym}-31` } }).toArray(),
    leaves.find({ employee: id, status: "approved", startDate: { $lte: `${ym}-31` }, endDate: { $gte: `${ym}-01` } }).toArray(),
    holidays.find({ _id: { $gte: `${ym}-01`, $lte: `${ym}-31` } }).toArray(),
    settings.findOne({ _id: "work" }),
    tasks.find({ employee: id, status: { $ne: "done" } }).sort({ dueDate: 1 }).limit(5).toArray(),
    leaves.find({ employee: id, status: "approved", startDate: { $gte: `${today.slice(0, 4)}-01-01` } }).toArray(),
    canSeePay(me.role),
  ]);
  const shiftStart = e.shiftStart ?? (typeof work?.shiftStart === "string" ? work.shiftStart : "08:30");
  const shiftEnd = e.shiftEnd ?? (typeof work?.shiftEnd === "string" ? work.shiftEnd : "17:30");
  const records = monthRecords(e, ym, today, punchRows, leaveRows, new Set(holidayRows.map((h) => h._id)), shiftStart);
  const used = (t: string) => yearLeaves.filter((l) => l.type === t).reduce((sum, l) => sum + l.days, 0);
  return ok({
    id, name: fullName(e), code: e.code, position: e.position, branch: branch?.name ?? "", active: e.active,
    ini: (e.nickname || e.firstName), photo: Boolean(e.photo),
    summary: summarize(records),
    idCard: e.idCard ?? "", bankName: e.bankName ?? "", bankAccount: e.bankAccount ?? "",
    emergency: e.emergencyName ? { name: e.emergencyName, phone: e.emergencyPhone ?? "", relation: e.emergencyRelation ?? "" } : null,
    pdpaConsent: e.pdpaConsent?.at ?? null, department: e.department ?? "", me: { role: me.role },
    startDate: e.startDate, tenure: tenureText(tenure(e.startDate, today)), phone: e.phone ?? "", shiftStart, shiftEnd,
    ...(seesPay ? { salary: e.salary, positionAllowance: e.positionAllowance, diligenceAllowance: e.diligenceAllowance ?? 0 } : {}),
    leaveUsed: { annual: used("annual"), sick: used("sick"), personal: used("personal"), other: used("other") },
    tasks: taskRows.map((t) => ({ id: t._id, title: t.title, dueDate: t.dueDate })),
    history: records.toReversed().slice(0, 14).map((d) => ({ date: d.date, status: d.status, checkIn: d.checkIn ?? null, checkOut: d.checkOut ?? null, lateMinutes: d.lateMinutes })),
  });
}
