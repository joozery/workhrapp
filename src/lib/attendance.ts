import { thaiWorkDate, thaiWorkTime } from "./format";
import type { EmployeeDoc, LeaveDoc } from "./mongodb";

export const SHIFT = { start: "08:30", end: "17:30" };
export type AttendanceStatus = "present" | "late" | "absent" | "leave" | "off";

const toMinutes = (hhmm: string) => { const [h, m] = hhmm.split(":").map(Number); return h * 60 + m; };

/** YYYY-MM-DD → 0 (Sunday) … 6. */
export const weekday = (date: string) => new Date(`${date}T00:00:00Z`).getUTCDay();

export function addDays(date: string, n: number) {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export const todayBangkok = () => thaiWorkDate(new Date());

export type DayRecord = { date: string; status: AttendanceStatus; checkIn?: string; checkOut?: string; lateMinutes: number };

/**
 * Same rules as the HR dashboard: a punch decides present/late (after SHIFT.start); otherwise the weekly day off,
 * then approved leave, otherwise absent. Today without a punch is not absent yet, and days before the start date are skipped.
 */
export function monthRecords(
  employee: Pick<EmployeeDoc, "dayOff" | "startDate">,
  ym: string,
  today: string,
  punches: { date: string; checkIn: string; checkOut: string | null }[],
  leaves: Pick<LeaveDoc, "startDate" | "endDate">[],
  holidays: ReadonlySet<string> = new Set(),
  shiftStart: string = SHIFT.start,
): DayRecord[] {
  const punchOf = new Map(punches.map((p) => [p.date, p]));
  const records: DayRecord[] = [];
  const [y, m] = ym.split("-").map(Number);
  const last = `${ym}-${String(new Date(y, m, 0).getDate()).padStart(2, "0")}`;
  for (let date = `${ym}-01`; date <= last && date <= today; date = addDays(date, 1)) {
    if (date < employee.startDate) continue;
    const p = punchOf.get(date);
    if (p) {
      const checkIn = thaiWorkTime(p.checkIn);
      const lateMinutes = Math.max(0, toMinutes(checkIn) - toMinutes(shiftStart));
      records.push({ date, status: lateMinutes > 0 ? "late" : "present", checkIn, checkOut: p.checkOut ? thaiWorkTime(p.checkOut) : undefined, lateMinutes });
    } else if (weekday(date) === employee.dayOff || holidays.has(date)) records.push({ date, status: "off", lateMinutes: 0 });
    else if (leaves.some((l) => l.startDate <= date && l.endDate >= date)) records.push({ date, status: "leave", lateMinutes: 0 });
    else if (date < today) records.push({ date, status: "absent", lateMinutes: 0 });
  }
  return records;
}

export function summarize(records: DayRecord[]) {
  const count = (s: AttendanceStatus) => records.filter((r) => r.status === s).length;
  return {
    worked: count("present") + count("late"),
    late: count("late"),
    lateMinutes: records.reduce((sum, r) => sum + r.lateMinutes, 0),
    leave: count("leave"),
    absent: count("absent"),
  };
}

/** Working days in [start, end] excluding the weekly day off and company holidays. */
export function workingDays(dayOff: number, start: string, end: string, holidays: ReadonlySet<string> = new Set()) {
  let n = 0;
  for (let d = start; d <= end; d = addDays(d, 1)) if (weekday(d) !== dayOff && !holidays.has(d)) n++;
  return n;
}

export const maskIdCard = (id?: string) =>
  id && /^\d{13}$/.test(id) ? `${id[0]}-xxxx-xxxxx-${id.slice(10, 12)}-${id[12]}` : "—";
export const maskAccount = (acc?: string) => (acc && acc.length > 4 ? `xxx-x-x${acc.slice(-4)}-x` : acc ? "xxxx" : "");
