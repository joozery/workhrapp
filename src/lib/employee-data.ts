import "server-only";
import { monthRecords, todayBangkok } from "./attendance";
import type { CurrentEmployee } from "./current-employee";
import { collections, type PayslipData } from "./mongodb";

export const currentMonth = () => todayBangkok().slice(0, 7);

/** Attendance for one month, computed from real punches and approved leave. */
export async function attendanceFor(employee: Pick<CurrentEmployee, "_id" | "dayOff" | "startDate">, ym: string) {
  const { punches, leaves, holidays } = await collections();
  const [punchRows, leaveRows, holidayRows] = await Promise.all([
    punches.find({ employee: employee._id, date: { $gte: `${ym}-01`, $lte: `${ym}-31` } }).toArray(),
    leaves.find({ employee: employee._id, status: "approved", startDate: { $lte: `${ym}-31` }, endDate: { $gte: `${ym}-01` } }).toArray(),
    holidays.find({ _id: { $gte: `${ym}-01`, $lte: `${ym}-31` } }).toArray(),
  ]);
  return monthRecords(employee, ym, todayBangkok(), punchRows, leaveRows, new Set(holidayRows.map((h) => h._id)));
}

export type ClosedSlip = { month: string; closedAt: string; slip: PayslipData };

/** Months HR has closed that include this employee, newest first. Only closed months are visible to employees. */
export async function closedSlips(employeeId: string): Promise<ClosedSlip[]> {
  const { runs } = await collections();
  const rows = await runs
    .find({ "payslips.employee": employeeId }, { projection: { closedAt: 1, payslips: { $elemMatch: { employee: employeeId } } } })
    .sort({ _id: -1 })
    .toArray();
  return rows.flatMap((run) => (run.payslips?.[0] ? [{ month: run._id, closedAt: run.closedAt, slip: run.payslips[0].slip }] : []));
}

/** Last 6 closed months open directly; older ones only when HR approved a slip request for that month. */
export async function visibleSlips(employeeId: string) {
  const { requests } = await collections();
  const [all, approved] = await Promise.all([
    closedSlips(employeeId),
    requests.find({ employee: employeeId, kind: "slip", status: "approved" }, { projection: { month: 1 } }).toArray(),
  ]);
  const allowed = new Set(approved.map((r) => r.month));
  return all.filter((s, i) => i < 6 || allowed.has(s.month));
}
