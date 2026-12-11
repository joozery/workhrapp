import "server-only";
import { collections, type TaskDoc } from "./mongodb";
import { deleteFile, uploadFile, type StoredFile } from "./storage";

export const MAX_TASK_FILES = 3;

/**
 * An employee hands in their own task (doing → submitted) with a note and up to 3 photos/PDFs.
 * Returns an error message, or "" on success. Files from an earlier (returned) submission are replaced.
 */
export async function submitTaskWork(employeeId: string, id: string, note: string, files: File[]): Promise<string> {
  const real = files.filter((f) => f.size > 0);
  if (real.length > MAX_TASK_FILES) return `แนบได้ไม่เกิน ${MAX_TASK_FILES} ไฟล์`;
  const { tasks } = await collections();
  const task = await tasks.findOne({ _id: id, employee: employeeId, status: "doing" }, { projection: { submitFiles: 1 } });
  if (!task) return "ไม่สามารถเปลี่ยนสถานะงานนี้ได้";

  const stored: StoredFile[] = [];
  try {
    for (const f of real) stored.push(await uploadFile(`tasks/${employeeId}`, f));
  } catch (e) {
    await Promise.all(stored.map((s) => deleteFile(s.key).catch(() => undefined)));
    return e instanceof Error ? e.message : "อัปโหลดไฟล์ไม่สำเร็จ";
  }
  const now = new Date().toISOString();
  const set: Partial<TaskDoc> = { status: "submitted", updatedAt: now, submittedAt: now, submitNote: note.trim().slice(0, 300) };
  const result = await tasks.updateOne(
    { _id: id, employee: employeeId, status: "doing" },
    { $set: { ...set, ...(stored.length ? { submitFiles: stored } : {}) } },
  );
  if (result.matchedCount === 0) {
    await Promise.all(stored.map((s) => deleteFile(s.key).catch(() => undefined)));
    return "ไม่สามารถเปลี่ยนสถานะงานนี้ได้";
  }
  if (stored.length) await Promise.all((task.submitFiles ?? []).map((s) => deleteFile(s.key).catch(() => undefined)));
  return "";
}
