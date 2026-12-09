import { type NextRequest } from "next/server";
import { apiManager, fail, ok } from "@/lib/api-auth";
import { attachProofAs } from "@/lib/manager-admin-ops";

/** multipart: id (approved advance request), file → attaches the bank transfer slip the employee can open in the app. */
export async function POST(request: NextRequest) {
  const me = await apiManager(request);
  if (!me) return fail("กรุณาเข้าสู่ระบบใหม่", 401);
  const f = await request.formData().catch(() => undefined);
  if (!f) return fail("ข้อมูลไม่ถูกต้อง");
  const error = await attachProofAs(me, f, "แอป Flutter");
  return error ? fail(error, 409) : ok({ ok: true });
}
