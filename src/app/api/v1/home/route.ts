import { type NextRequest } from "next/server";
import { apiEmployee, fail, ok, publicEmployee } from "@/lib/api-auth";
import { summarize, todayBangkok } from "@/lib/attendance";
import { attendanceFor, closedSlips, currentMonth, shiftFor } from "@/lib/employee-data";
import { collections } from "@/lib/mongodb";

export async function GET(request: NextRequest) {
  const me = await apiEmployee(request);
  if (!me) return fail("unauthorized", 401);
  const month = currentMonth();
  const today = todayBangkok();
  const { punches, announcements } = await collections();
  const [records, slips, shift, punch, news] = await Promise.all([
    attendanceFor(me, month), closedSlips(me._id), shiftFor(me),
    punches.findOne({ employee: me._id, date: today }),
    announcements.find({}).sort({ createdAt: -1 }).limit(5).toArray(),
  ]);
  const latest = slips[0];
  return ok({
    employee: publicEmployee(me),
    today,
    shift,
    punch: punch ? { checkIn: punch.checkIn, checkOut: punch.checkOut } : null,
    month,
    summary: summarize(records),
    latestSlip: latest ? { month: latest.month, net: latest.slip.net, totalEarnings: latest.slip.totalEarnings, totalDeductions: latest.slip.totalDeductions } : null,
    news: news.map(a => ({ id: a._id, title: a.title, body: a.body, createdAt: a.createdAt })),
  });
}
