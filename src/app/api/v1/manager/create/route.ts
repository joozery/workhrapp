import { type NextRequest } from "next/server";
import { apiManager, fail, ok } from "@/lib/api-auth";
import { createAdvanceForAs, createLeaveForAs } from "@/lib/manager-create";

/** Record on behalf of an employee. Body: { kind: "leave", employee, type, startDate, endDate, reason?, approveNow? } or { kind: "advance", employee, amount, note?, approveNow? }. */
export async function POST(request: NextRequest) {
  const me = await apiManager(request);
  if (!me) return fail("กรุณาเข้าสู่ระบบใหม่", 401);
  const b = await request.json().catch(() => ({}));
  const f = new FormData();
  for (const k of ["employee", "type", "startDate", "endDate", "reason", "amount", "note"]) f.set(k, String(b[k] ?? ""));
  if (b.approveNow === true) f.set("approveNow", "on");
  const run = b.kind === "leave" ? createLeaveForAs : b.kind === "advance" ? createAdvanceForAs : undefined;
  if (!run) return fail("ข้อมูลไม่ถูกต้อง");
  const error = await run(me, f, "แอป Flutter");
  return error ? fail(error, 409) : ok({ ok: true });
}
