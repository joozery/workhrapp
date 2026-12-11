import "server-only";
import { addDays, SHIFT, todayBangkok, weekday, type AttendanceStatus } from "./attendance";
import { thaiWorkTime } from "./format";
import { collections, type BranchDoc, type EmployeeDoc } from "./mongodb";

export type StaffRef = Pick<EmployeeDoc, "_id" | "code" | "prefix" | "firstName" | "lastName" | "nickname" | "position" | "branchId" | "dayOff" | "active"> & { photo?: EmployeeDoc["photo"]; shiftStart?: string };
export const fullName = (e?: { prefix: string; firstName: string; lastName: string }) => (e ? `${e.prefix}${e.firstName} ${e.lastName}` : "ไม่พบพนักงาน");
export const SAFE = { passwordHash: 0, idCard: 0, bankAccount: 0, bankName: 0, documents: 0 } as const;

export async function activeStaff() {
  const { employees, branches } = await collections();
  const [staff, branchList] = await Promise.all([employees.find({ active: true }, { projection: SAFE }).sort({ code: 1 }).toArray(), branches.find().toArray()]);
  const branchOf = new Map<string, BranchDoc>(branchList.map((b) => [b._id, b]));
  return { staff, branchOf, branchList };
}

export type DayRow = { employee: EmployeeDoc; branch?: BranchDoc; status: AttendanceStatus; checkIn?: string; checkOut?: string; lateMinutes: number };

const toMin = (hhmm: string) => { const [h, m] = hhmm.split(":").map(Number); return h * 60 + m; };

/** Everyone's status for one day, with the same rules as the dashboard's attendance page. */
export async function dayBoard(date: string) {
  const { punches, leaves, holidays, settings } = await collections();
  const { staff, branchOf } = await activeStaff();
  const today = todayBangkok();
  const [punchRows, leaveRows, holiday, work] = await Promise.all([
    punches.find({ date }).toArray(),
    leaves.find({ status: "approved", startDate: { $lte: date }, endDate: { $gte: date } }).toArray(),
    holidays.findOne({ _id: date }),
    settings.findOne({ _id: "work" }),
  ]);
  const shiftStart = typeof work?.shiftStart === "string" ? work.shiftStart : SHIFT.start;
  const punchOf = new Map(punchRows.map((p) => [p.employee, p]));
  const rows: DayRow[] = [];
  for (const employee of staff) {
    if (date < employee.startDate) continue;
    const p = punchOf.get(employee._id);
    const start = employee.shiftStart ?? shiftStart;
    let status: AttendanceStatus; let lateMinutes = 0;
    if (p) {
      lateMinutes = Math.max(0, toMin(thaiWorkTime(p.checkIn)) - toMin(start));
      status = lateMinutes > 0 ? "late" : "present";
    } else if (holiday || weekday(date) === employee.dayOff) status = "off";
    else if (leaveRows.some((l) => l.employee === employee._id)) status = "leave";
    else status = "absent"; // today without a scan yet: the page labels it "ยังไม่สแกน"
    rows.push({ employee: employee as EmployeeDoc, branch: branchOf.get(employee.branchId), status, checkIn: p ? thaiWorkTime(p.checkIn) : undefined, checkOut: p?.checkOut ? thaiWorkTime(p.checkOut) : undefined, lateMinutes });
  }
  return { rows, holiday: holiday?.name, today };
}

export async function pendingCounts() {
  const { leaves, requests, tasks } = await collections();
  const [leave, request, task] = await Promise.all([
    leaves.countDocuments({ status: "pending" }),
    requests.countDocuments({ status: "pending" }),
    tasks.countDocuments({ status: "submitted" }),
  ]);
  return { leave, request, task, total: leave + request + task };
}

export { addDays, todayBangkok };
