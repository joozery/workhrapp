import { type NextRequest } from "next/server";
import { apiManager, fail, ok } from "@/lib/api-auth";
import { decideLeaveAs, decideRequestAs, isDecision, reviewTaskAs } from "@/lib/manager-decisions";

/** Body: { kind: "leave"|"request"|"task", id, decision: "approved"|"rejected", note? }. Same rules as the /m approvals page. */
export async function POST(request: NextRequest) {
  const me = await apiManager(request);
  if (!me) return fail("กรุณาเข้าสู่ระบบใหม่", 401);
  const b = await request.json().catch(() => ({}));
  const id = String(b.id ?? "").slice(0, 60), note = String(b.note ?? "").slice(0, 300);
  if (!id || !isDecision(b.decision)) return fail("ข้อมูลไม่ถูกต้อง");
  const run = b.kind === "leave" ? decideLeaveAs : b.kind === "request" ? decideRequestAs : b.kind === "task" ? reviewTaskAs : undefined;
  if (!run) return fail("ข้อมูลไม่ถูกต้อง");
  const error = await run(me, id, b.decision, note, "แอป Flutter");
  return error ? fail(error, 409) : ok({ ok: true });
}
