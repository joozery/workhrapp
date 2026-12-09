import { type NextRequest } from "next/server";
import { apiEmployee, fail, ok } from "@/lib/api-auth";
import { addDays, todayBangkok } from "@/lib/attendance";
import { attendanceFor } from "@/lib/employee-data";
import { collections } from "@/lib/mongodb";

export async function GET(request: NextRequest) {
  const me = await apiEmployee(request);
  if (!me) return fail("unauthorized", 401);
  const today = todayBangkok();
  const q = request.nextUrl.searchParams.get("m") ?? "";
  const month = /^\d{4}-(0[1-9]|1[0-2])$/.test(q) ? q : today.slice(0, 7);
  const first = `${month}-01`, last = `${month}-31`;
  const { holidays, leaves, tasks } = await collections();
  const [records, hol, lv, tk, upcoming] = await Promise.all([
    attendanceFor(me, month),
    holidays.find({ _id: { $gte: first, $lte: last } }).sort({ _id: 1 }).toArray(),
    leaves.find({ employee: me._id, status: { $in: ["approved", "pending"] }, startDate: { $lte: last }, endDate: { $gte: first } }).toArray(),
    tasks.find({ employee: me._id, dueDate: { $gte: first, $lte: last } }, { projection: { title: 1, dueDate: 1, status: 1 } }).toArray(),
    holidays.find({ _id: { $gte: today, $lte: addDays(today, 180) } }).sort({ _id: 1 }).limit(5).toArray(),
  ]);
  return ok({
    month, today, dayOff: me.dayOff, startDate: me.startDate,
    holidays: hol.map(h => ({ date: h._id, name: h.name })),
    leaves: lv.map(l => ({ start: l.startDate, end: l.endDate, type: l.type, status: l.status })),
    records: records.map(r => ({ date: r.date, status: r.status, checkIn: r.checkIn, checkOut: r.checkOut, lateMinutes: r.lateMinutes })),
    tasks: tk.map(t => ({ date: t.dueDate, title: t.title, status: t.status })),
    upcoming: upcoming.map(h => ({ date: h._id, name: h.name })),
  });
}
