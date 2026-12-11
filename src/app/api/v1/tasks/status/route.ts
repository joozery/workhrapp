import { type NextRequest } from "next/server";
import { apiEmployee, fail, ok } from "@/lib/api-auth";
import { appAudit } from "@/lib/audit";
import { collections } from "@/lib/mongodb";
import { submitTaskWork } from "@/lib/task-submit";

/** POST {id, status: doing|submitted, note?} — the employee moves their own task forward. Submitting may be multipart/form-data with up to 3 `files` (photos/PDF). */
export async function POST(request: NextRequest) {
  const me = await apiEmployee(request);
  if (!me) return fail("unauthorized", 401);
  let b: Record<string, unknown> = {}, files: File[] = [];
  if ((request.headers.get("content-type") ?? "").startsWith("multipart/")) {
    const form = await request.formData().catch(() => undefined);
    if (form) { b = Object.fromEntries([...form.entries()].filter(([, v]) => typeof v === "string")); files = form.getAll("files").filter((f): f is File => f instanceof File); }
  } else b = await request.json().catch(() => ({}));
  const id = String(b.id ?? ""), status = String(b.status ?? "");
  if (status !== "doing" && status !== "submitted") return fail("สถานะไม่ถูกต้อง");
  if (status === "submitted") {
    const error = await submitTaskWork(me._id, id, String(b.note ?? ""), files);
    if (error) return fail(error);
    await appAudit(me, "app.task", id, status);
    return ok({ ok: true });
  }
  const now = new Date().toISOString();
  const { tasks } = await collections();
  const result = await tasks.updateOne({ _id: id, employee: me._id, status: "todo" }, { $set: { status: "doing", updatedAt: now } });
  if (result.matchedCount === 0) return fail("ไม่สามารถเปลี่ยนสถานะงานนี้ได้");
  await appAudit(me, "app.task", id, status);
  return ok({ ok: true });
}
