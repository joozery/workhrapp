import { requireEmployee } from "@/lib/current-employee";
import { collections } from "@/lib/mongodb";
import { signedUrl, storageConfigured } from "@/lib/storage";

/** Transfer slip for the signed-in employee's own approved cash advance (one-minute signed link). */
export async function GET(_request: Request, { params }: RouteContext<"/requests/[id]/proof">) {
  const me = await requireEmployee();
  const { id } = await params;
  if (!storageConfigured()) return new Response("ยังไม่ได้ตั้งค่าที่เก็บไฟล์", { status: 503 });
  const { requests } = await collections();
  const req = await requests.findOne({ _id: id, employee: me._id, kind: "advance" }, { projection: { proof: 1 } });
  if (!req?.proof) return new Response("ไม่พบไฟล์", { status: 404 });
  return Response.redirect(await signedUrl(req.proof), 302);
}
