import { type NextRequest } from "next/server";
import { apiManager, fail, ok } from "@/lib/api-auth";
import { changeOwnPasswordAs } from "@/lib/manager-hr-ops";

/** POST { current, next } → changes the signed-in manager's own password. The token stops working afterwards, so the app signs in again. */
export async function POST(request: NextRequest) {
  const me = await apiManager(request);
  if (!me) return fail("กรุณาเข้าสู่ระบบใหม่", 401);
  const b = await request.json().catch(() => ({}));
  const error = await changeOwnPasswordAs(me, String(b.current ?? ""), String(b.next ?? ""));
  return error ? fail(error, 409) : ok({ ok: true });
}
