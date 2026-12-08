import { requireEmployee } from "@/lib/current-employee";
import { collections } from "@/lib/mongodb";
import { signedUrl, storageConfigured } from "@/lib/storage";

/** The signed-in employee's own profile photo (redirects to a one-minute bucket link). */
export async function GET() {
  const me = await requireEmployee();
  if (!storageConfigured()) return new Response("ยังไม่ได้ตั้งค่าที่เก็บไฟล์", { status: 503 });
  const { employees } = await collections();
  const e = await employees.findOne({ _id: me._id }, { projection: { photo: 1 } });
  if (!e?.photo) return new Response("ไม่พบรูป", { status: 404 });
  return Response.redirect(await signedUrl(e.photo), 302);
}
