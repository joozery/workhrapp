import { managerAudit } from "@/lib/audit";
import { getCurrentManager } from "@/lib/current-manager";
import { collections } from "@/lib/mongodb";
import { signedUrl, storageConfigured } from "@/lib/storage";

/** /m/file?kind=leave|task&id=…&n=… → redirect to a one-minute link of a leave attachment or a task photo. HR/executives only; every open is logged. */
export async function GET(request: Request) {
  const me = await getCurrentManager();
  if (!me) return new Response("unauthorized", { status: 401 });
  if (!storageConfigured()) return new Response("ยังไม่ได้ตั้งค่าที่เก็บไฟล์", { status: 503 });
  const q = new URL(request.url).searchParams;
  const kind = q.get("kind"), id = q.get("id") ?? "", n = Number(q.get("n") ?? 0);
  const { leaves, tasks } = await collections();
  if (kind === "leave") {
    const l = await leaves.findOne({ _id: id }, { projection: { attachment: 1, employee: 1 } });
    if (!l?.attachment) return new Response("ไม่พบไฟล์แนบ", { status: 404 });
    await managerAudit(me, "leave.attachment", id, `${l.employee} · ${l.attachment.name} · แอปมือถือ`);
    return Response.redirect(await signedUrl(l.attachment), 302);
  }
  if (kind === "task") {
    const t = await tasks.findOne({ _id: id }, { projection: { submitFiles: 1, employee: 1 } });
    const f = Number.isInteger(n) ? t?.submitFiles?.[n] : undefined;
    if (!f) return new Response("ไม่พบไฟล์แนบ", { status: 404 });
    await managerAudit(me, "task.file", id, `${t!.employee} · ${f.name} · แอปมือถือ`);
    return Response.redirect(await signedUrl(f), 302);
  }
  return new Response("bad request", { status: 400 });
}
