import { type NextRequest } from "next/server";
import { apiManager, fail, ok } from "@/lib/api-auth";
import { collections } from "@/lib/mongodb";
import { addDays, dayBoard, fullName, pendingCounts } from "@/lib/manager-data";
import { overviewExtra } from "@/lib/manager-overview-extra";
import { todayBangkok } from "@/lib/attendance";

/** GET → today's attendance summary, pending counts, 7-day scan rate, people to follow up, latest news (same numbers as /m). */
export async function GET(request: NextRequest) {
  const me = await apiManager(request);
  if (!me) return fail("กรุณาเข้าสู่ระบบใหม่", 401);
  const { rows, today, holiday } = await dayBoard(todayBangkok());
  const rangeQ = Number(request.nextUrl.searchParams.get("range"));
  const range = rangeQ === 14 || rangeQ === 30 ? rangeQ : 7;
  const days = Array.from({ length: range }, (_, i) => addDays(today, i - (range - 1)));
  const week = await Promise.all(days.map(async (d) => {
    const w = (await dayBoard(d)).rows.filter((r) => r.status !== "off");
    return { date: d, pct: w.length ? Math.round((w.filter((r) => r.checkIn).length / w.length) * 100) : 0, off: w.length === 0 };
  }));
  const { announcements } = await collections();
  const news = await announcements.find({}).sort({ createdAt: -1 }).limit(2).toArray();

  const working = rows.filter((r) => r.status !== "off");
  const late = rows.filter((r) => r.status === "late");
  const missing = working.filter((r) => !r.checkIn && r.status === "absent");
  return ok({
    ...(await overviewExtra(me.role)),
    name: me.name, role: me.role, today, holiday: holiday ?? null,
    scanned: working.filter((r) => r.checkIn).length, working: working.length,
    late: late.length, missing: missing.length, leave: rows.filter((r) => r.status === "leave").length,
    pending: await pendingCounts(),
    week, range,
    followUp: [...late, ...missing].slice(0, 5).map((r) => ({ id: r.employee._id, ini: (r.employee.nickname || r.employee.firstName), photo: Boolean(r.employee.photo), name: fullName(r.employee), branch: r.branch?.name ?? "", checkIn: r.checkIn ?? null, status: r.status === "late" ? "late" : "missing" })),
    news: news.map((a) => ({ id: a._id, title: a.title, body: a.body.slice(0, 110) })),
  });
}
