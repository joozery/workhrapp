import { type NextRequest } from "next/server";
import { apiEmployee, fail, ok } from "@/lib/api-auth";
import { todayBangkok } from "@/lib/attendance";
import { collections } from "@/lib/mongodb";

export async function GET(request: NextRequest) {
  const me = await apiEmployee(request);
  if (!me) return fail("unauthorized", 401);
  const { tasks, dailyReports } = await collections();
  const today = todayBangkok();
  const [mine, reports] = await Promise.all([
    tasks.find({ employee: me._id }).sort({ dueDate: 1 }).limit(100).toArray(),
    dailyReports.find({ employee: me._id }).sort({ date: -1 }).limit(7).toArray(),
  ]);
  const rank = { doing: 0, todo: 1, submitted: 2, done: 3 } as const;
  mine.sort((a, b) => rank[a.status] - rank[b.status] || a.dueDate.localeCompare(b.dueDate));
  return ok({
    today,
    tasks: mine.map(t => ({ id: t._id, title: t.title, description: t.description, priority: t.priority, dueDate: t.dueDate, status: t.status, reviewNote: t.reviewNote, overdue: t.status !== "done" && t.dueDate < today })),
    reports: reports.map(r => ({ id: r._id, date: r.date, text: r.text, hasFile: Boolean(r.attachment), fileName: r.attachment?.name })),
  });
}
