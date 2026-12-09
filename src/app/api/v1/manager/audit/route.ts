import { type NextRequest } from "next/server";
import { apiManager, fail, ok } from "@/lib/api-auth";
import { AUDIT_ACTIONS } from "@/lib/audit-labels";
import { mongo } from "@/lib/mongodb";

type Log = { _id: string; at: string; userName: string; action: string; target?: string; detail?: string };

/** Executives only. GET → latest 60 audit entries (same as /m/audit). */
export async function GET(request: NextRequest) {
  const me = await apiManager(request);
  if (!me) return fail("กรุณาเข้าสู่ระบบใหม่", 401);
  if (me.role !== "executive") return fail("เฉพาะผู้บริหารเท่านั้น", 403);
  const rows = await (await mongo()).collection<Log>("auditLogs").find({}).sort({ at: -1 }).limit(60).toArray();
  return ok({ rows: rows.map((r) => ({ id: r._id, at: r.at, who: r.userName, action: (AUDIT_ACTIONS as Record<string, string>)[r.action] ?? r.action, detail: [r.target, r.detail].filter(Boolean).join(" · ") })) });
}
