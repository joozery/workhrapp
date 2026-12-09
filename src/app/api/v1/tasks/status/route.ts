import { type NextRequest } from "next/server";
import { apiEmployee, fail, ok } from "@/lib/api-auth";
import { appAudit } from "@/lib/audit";
import { collections } from "@/lib/mongodb";

/** POST {id, status: doing|submitted, note?} — the employee moves their own task forward. */
export async function POST(request: NextRequest) {
  const me = await apiEmployee(request);
  if (!me) return fail("unauthorized", 401);
  const b = await request.json().catch(() => ({}));
  const id = String(b.id ?? ""), status = String(b.status ?? "");
  if (status !== "doing" && status !== "submitted") return fail("สถานะไม่ถูกต้อง");
  const now = new Date().toISOString();
  const { tasks } = await collections();
  const result = await tasks.updateOne(
    { _id: id, employee: me._id, status: status === "doing" ? "todo" : "doing" },
    { $set: { status, updatedAt: now, ...(status === "submitted" ? { submittedAt: now, submitNote: String(b.note ?? "").trim().slice(0, 300) } : {}) } },
  );
  if (result.matchedCount === 0) return fail("ไม่สามารถเปลี่ยนสถานะงานนี้ได้");
  await appAudit(me, "app.task", id, status);
  return ok({ ok: true });
}
