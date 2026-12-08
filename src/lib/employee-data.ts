import "server-only";
import { monthRecords, SHIFT, todayBangkok } from "./attendance";
import type { CurrentEmployee } from "./current-employee";
import { collections, type PayslipData } from "./mongodb";

const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;
/** The employee's own shift if HR set one, else the company default from settings, else 08:30-17:30. */
export async function shiftFor(employee: { shiftStart?: string; shiftEnd?: string }) {
  const { settings } = await collections();
  const doc = await settings.findOne({ _id: "work" });
  const pick = (own: unknown, company: unknown, fallback: string) => (typeof own === "string" && HHMM.test(own) ? own : typeof company === "string" && HHMM.test(company) ? company : fallback);
  return { start: pick(employee.shiftStart, doc?.shiftStart, SHIFT.start), end: pick(employee.shiftEnd, doc?.shiftEnd, SHIFT.end) };
}

export const currentMonth = () => todayBangkok().slice(0, 7);

/** Attendance for one month, computed from real punches and approved leave. */
export async function attendanceFor(employee: Pick<CurrentEmployee, "_id" | "dayOff" | "startDate" | "shiftStart" | "shiftEnd">, ym: string) {
  const { punches, leaves, holidays } = await collections();
  const shift = await shiftFor(employee);
  const [punchRows, leaveRows, holidayRows] = await Promise.all([
    punches.find({ employee: employee._id, date: { $gte: `${ym}-01`, $lte: `${ym}-31` } }).toArray(),
    leaves.find({ employee: employee._id, status: "approved", startDate: { $lte: `${ym}-31` }, endDate: { $gte: `${ym}-01` } }).toArray(),
    holidays.find({ _id: { $gte: `${ym}-01`, $lte: `${ym}-31` } }).toArray(),
  ]);
  return monthRecords(employee, ym, todayBangkok(), punchRows, leaveRows, new Set(holidayRows.map((h) => h._id)), shift.start);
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
