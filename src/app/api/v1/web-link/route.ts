import { type NextRequest } from "next/server";
import { apiEmployee, fail, ok } from "@/lib/api-auth";
import { createEmployeeSession } from "@/lib/employee-activity-store";
import { collections } from "@/lib/mongodb";

const ALLOWED = /^\/print\/(slip\/\d{4}-\d{2}|certificate\/(work|salary))$/;

/** POST {path} → a 5-minute URL that opens one of the printable documents (slip / certificate) in an in-app web view. */
export async function POST(request: NextRequest) {
  const me = await apiEmployee(request);
  if (!me) return fail("unauthorized", 401);
  const b = await request.json().catch(() => ({}));
  const path = String(b.path ?? "");
  if (!ALLOWED.test(path)) return fail("เอกสารไม่ถูกต้อง");
  const { employees } = await collections();
  const doc = await employees.findOne({ _id: me._id }, { projection: { passwordHash: 1 } });
  if (!doc?.passwordHash) return fail("unauthorized", 401);
  const t = createEmployeeSession(me._id, doc.passwordHash, 300);
  return ok({ url: `${request.nextUrl.origin}/api/v1/open?t=${encodeURIComponent(t)}&p=${encodeURIComponent(path)}` });
}
