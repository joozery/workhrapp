import { type NextRequest } from "next/server";
import { apiManager, fail, ok } from "@/lib/api-auth";
import { resetEmployeePasswordAs } from "@/lib/manager-create";

/** POST { password } → temporary password; the employee must change it at next login. */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const me = await apiManager(request);
  if (!me) return fail("กรุณาเข้าสู่ระบบใหม่", 401);
  const { id } = await params;
  const b = await request.json().catch(() => ({}));
  const error = await resetEmployeePasswordAs(me, id, String(b.password ?? ""), "แอป Flutter");
  return error ? fail(error, 409) : ok({ ok: true });
}
