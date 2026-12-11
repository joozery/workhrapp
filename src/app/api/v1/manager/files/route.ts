import { type NextRequest } from "next/server";
import { apiManager, fail, ok } from "@/lib/api-auth";
import { managerAudit } from "@/lib/audit";
import { collections } from "@/lib/mongodb";
import { signedUrl, storageConfigured } from "@/lib/storage";

/**
 * GET ?kind=leave|task&id=<id>&n=<index> → { url, name, type }: a link to a leave attachment (medical certificate) or a photo an
 * employee attached when handing in a task. The link lasts one minute and every open is logged, like the HR dashboard.
 */
export async function GET(request: NextRequest) {
  const me = await apiManager(request);
  if (!me) return fail("กรุณาเข้าสู่ระบบใหม่", 401);
  if (!storageConfigured()) return fail("ยังไม่ได้ตั้งค่าที่เก็บไฟล์ในระบบ", 503);
  const q = request.nextUrl.searchParams;
  const kind = q.get("kind"), id = q.get("id") ?? "", n = Number(q.get("n") ?? 0);
  const { leaves, tasks } = await collections();
  if (kind === "leave") {
    const l = await leaves.findOne({ _id: id }, { projection: { attachment: 1, employee: 1 } });
    if (!l?.attachment) return fail("ไม่พบไฟล์แนบ", 404);
    await managerAudit(me, "leave.attachment", id, `${l.employee} · ${l.attachment.name} · แอปมือถือ`);
    return ok({ url: await signedUrl(l.attachment), name: l.attachment.name, type: l.attachment.type });
  }
  if (kind === "task") {
    const t = await tasks.findOne({ _id: id }, { projection: { submitFiles: 1, employee: 1 } });
    const f = Number.isInteger(n) ? t?.submitFiles?.[n] : undefined;
    if (!f) return fail("ไม่พบไฟล์แนบ", 404);
    await managerAudit(me, "task.file", id, `${t!.employee} · ${f.name} · แอปมือถือ`);
    return ok({ url: await signedUrl(f), name: f.name, type: f.type });
  }
  if (kind === "empdoc") {
    const { employees } = await collections();
    const e = await employees.findOne({ _id: id }, { projection: { documents: 1, code: 1 } });
    const d = e?.documents?.find((x) => x.id === (q.get("doc") ?? ""));
    if (!d) return fail("ไม่พบเอกสาร", 404);
    await managerAudit(me, "employee.document", id, `เปิด ${d.title} (${d.file.name}) · แอปมือถือ`);
    return ok({ url: await signedUrl(d.file), name: d.file.name, type: d.file.type });
  }
  return fail("ข้อมูลไม่ถูกต้อง");
}
