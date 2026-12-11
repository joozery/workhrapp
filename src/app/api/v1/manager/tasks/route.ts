import { type NextRequest } from "next/server";
import { managerAudit } from "@/lib/audit";
import { apiManager, fail, ok } from "@/lib/api-auth";
import { todayBangkok } from "@/lib/attendance";
import { fullName, SAFE } from "@/lib/manager-data";
import { collections, type TaskStatus } from "@/lib/mongodb";
import { createTaskAs } from "@/lib/manager-create";

const STATUSES: TaskStatus[] = ["todo", "doing", "submitted", "done"];

/** GET ?status= → { today, rows[] } (60, by due date), same as /m/tasks. */
export async function GET(request: NextRequest) {
  if (!(await apiManager(request))) return fail("กรุณาเข้าสู่ระบบใหม่", 401);
  const s = request.nextUrl.searchParams.get("status") ?? "";
  const filter = STATUSES.includes(s as TaskStatus) ? { status: s as TaskStatus } : {};
  const { tasks, employees } = await collections();
  const [rows, staff] = await Promise.all([tasks.find(filter).sort({ dueDate: 1 }).limit(60).toArray(), employees.find({}, { projection: SAFE }).toArray()]);
  const who = new Map(staff.map((e) => [e._id, e]));
  return ok({
    today: todayBangkok(),
    rows: rows.map((t) => ({ id: t._id, title: t.title, description: t.description, who: fullName(who.get(t.employee)), status: t.status, priority: t.priority, dueDate: t.dueDate, submitNote: t.submitNote, files: (t.submitFiles ?? []).map((f) => ({ name: f.name, type: f.type })) })),
  });
}

/** POST { employee, title, description?, priority, dueDate } */
export async function POST(request: NextRequest) {
  const me = await apiManager(request);
  if (!me) return fail("กรุณาเข้าสู่ระบบใหม่", 401);
  const b = await request.json().catch(() => ({}));
  const f = new FormData();
  for (const k of ["employee", "title", "description", "priority", "dueDate"]) f.set(k, String(b[k] ?? ""));
  const error = await createTaskAs(me, f, "แอป Flutter");
  return error ? fail(error, 409) : ok({ ok: true });
}

/** DELETE ?id= → removes a task (audited). */
export async function DELETE(request: NextRequest) {
  const me = await apiManager(request);
  if (!me) return fail("กรุณาเข้าสู่ระบบใหม่", 401);
  const id = request.nextUrl.searchParams.get("id") ?? "";
  const { tasks } = await collections();
  const t = await tasks.findOneAndDelete({ _id: id });
  if (!t) return fail("ไม่พบงาน", 404);
  await managerAudit(me, "task.delete", id, `${t.title} · แอป Flutter`);
  return ok({ ok: true });
}
