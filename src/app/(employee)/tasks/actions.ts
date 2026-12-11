"use server";

import { revalidatePath } from "next/cache";
import { todayBangkok } from "@/lib/attendance";
import { appAudit } from "@/lib/audit";
import { requireEmployee } from "@/lib/current-employee";
import { collections } from "@/lib/mongodb";
import { submitTaskWork } from "@/lib/task-submit";
import { deleteFile, uploadFile, type StoredFile } from "@/lib/storage";

export type FormResult = { ok: true } | { ok: false; error: string };
const fail = (error: string): FormResult => ({ ok: false, error });

/** The employee moves their own task forward: todo → doing, or doing → submitted (with a note) for HR to review. */
export async function setTaskStatus(id: string, status: "doing" | "submitted", note: string): Promise<FormResult> {
  const me = await requireEmployee();
  if (status !== "doing" && status !== "submitted") return fail("สถานะไม่ถูกต้อง");
  const now = new Date().toISOString();
  const { tasks } = await collections();
  const result = await tasks.updateOne(
    { _id: id, employee: me._id, status: status === "doing" ? "todo" : "doing" },
    { $set: { status, updatedAt: now, ...(status === "submitted" ? { submittedAt: now, submitNote: String(note ?? "").trim().slice(0, 300) } : {}) } },
  );
  if (result.matchedCount === 0) return fail("ไม่สามารถเปลี่ยนสถานะงานนี้ได้");
  await appAudit(me, "app.task", id, status);
  revalidatePath("/tasks");
  return { ok: true };
}

/** Hand in a task with a note and up to 3 photos/PDFs. FormData: id, note, files (repeated). */
export async function submitTask(formData: FormData): Promise<FormResult> {
  const me = await requireEmployee();
  const files = formData.getAll("files").filter((f): f is File => f instanceof File);
  const error = await submitTaskWork(me._id, String(formData.get("id") ?? ""), String(formData.get("note") ?? ""), files);
  if (error) return fail(error);
  await appAudit(me, "app.task", String(formData.get("id") ?? ""), "submitted");
  revalidatePath("/tasks");
  return { ok: true };
}

/** One report per day (saving again the same day replaces it). FormData: text, optional file (JPG/PNG/WebP/PDF up to 4 MB). */
export async function saveDailyReport(formData: FormData): Promise<FormResult> {
  const me = await requireEmployee();
  const text = String(formData.get("text") ?? "").trim().slice(0, 1500);
  const file = formData.get("file");
  if (text.length < 3) return fail("กรุณาเขียนสรุปงานของวันนี้");
  const date = todayBangkok();
  const id = `${me._id}|${date}`;
  const { dailyReports } = await collections();
  const existing = await dailyReports.findOne({ _id: id }, { projection: { attachment: 1 } });
  let attachment: StoredFile | undefined = existing?.attachment;
  if (file instanceof File && file.size > 0) {
    try { attachment = await uploadFile(`reports/${me._id}`, file); } catch (error) { return fail(error instanceof Error ? error.message : "อัปโหลดไฟล์ไม่สำเร็จ"); }
    if (existing?.attachment) await deleteFile(existing.attachment.key).catch(() => undefined);
  }
  const now = new Date().toISOString();
  await dailyReports.updateOne({ _id: id }, { $set: { employee: me._id, date, text, updatedAt: now, ...(attachment ? { attachment } : {}) }, $setOnInsert: { createdAt: now } }, { upsert: true });
  await appAudit(me, "app.report", date);
  revalidatePath("/tasks");
  return { ok: true };
}
