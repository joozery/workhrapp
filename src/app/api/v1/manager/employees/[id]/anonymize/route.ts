import { type NextRequest } from "next/server";
import { apiManager, fail, ok } from "@/lib/api-auth";
import { anonymizeEmployeeAs } from "@/lib/manager-hr-ops";

/** POST { code } → PDPA erasure of a former employee (executives only; the employee code must be typed to confirm). */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const me = await apiManager(request);
  if (!me) return fail("กรุณาเข้าสู่ระบบใหม่", 401);
  const { id } = await params;
  const b = await request.json().catch(() => ({}));
  const error = await anonymizeEmployeeAs(me, id, String(b.code ?? ""));
  return error ? fail(error, 409) : ok({ ok: true });
}
