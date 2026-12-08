import { type NextRequest } from "next/server";
import { API_TOKEN_TTL, apiEmployee, fail, ok } from "@/lib/api-auth";
import { createEmployeeSession } from "@/lib/employee-activity-store";
import { collections } from "@/lib/mongodb";
import { hashPassword, verifyPassword } from "@/lib/password";

/** Body: { current, next }. Returns a fresh token (the old one dies with the old password hash). */
export async function POST(request: NextRequest) {
  const me = await apiEmployee(request);
  if (!me) return fail("unauthorized", 401);
  const b = await request.json().catch(() => ({}));
  const current = String(b.current ?? ""), next = String(b.next ?? "");
  if (next.length < 8) return fail("รหัสผ่านใหม่ต้องยาวอย่างน้อย 8 ตัวอักษร");
  if (next.length > 100) return fail("รหัสผ่านยาวเกินไป");
  if (next === me.code || next === current) return fail("รหัสผ่านใหม่ต้องไม่ซ้ำกับรหัสพนักงานหรือรหัสผ่านเดิม");
  const { employees } = await collections();
  const doc = await employees.findOne({ _id: me._id }, { projection: { passwordHash: 1 } });
  if (!verifyPassword(current, doc?.passwordHash)) return fail("รหัสผ่านปัจจุบันไม่ถูกต้อง");
  const passwordHash = hashPassword(next);
  await employees.updateOne({ _id: me._id }, { $set: { passwordHash, mustChangePassword: false } });
  return ok({ token: createEmployeeSession(me._id, passwordHash, API_TOKEN_TTL) });
}
