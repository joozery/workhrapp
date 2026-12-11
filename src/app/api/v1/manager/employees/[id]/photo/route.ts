import { type NextRequest } from "next/server";
import { apiManager, fail, ok } from "@/lib/api-auth";
import { setEmployeePhotoAs } from "@/lib/manager-hr-ops";

/** POST multipart { file } → replaces the employee's profile photo. */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const me = await apiManager(request);
  if (!me) return fail("กรุณาเข้าสู่ระบบใหม่", 401);
  const { id } = await params;
  const form = await request.formData().catch(() => undefined);
  const f = form?.get("file");
  const error = await setEmployeePhotoAs(me, id, f instanceof File && f.size > 0 ? f : undefined);
  return error ? fail(error, 409) : ok({ ok: true });
}
