import { type NextRequest } from "next/server";
import { API_TOKEN_TTL, fail, ok } from "@/lib/api-auth";
import { appAudit } from "@/lib/audit";
import { createEmployeeSession, sessionConfigured } from "@/lib/employee-activity-store";
import { collections } from "@/lib/mongodb";
import { verifyPassword } from "@/lib/password";

const MAX_FAILURES = 5;
const LOCK_MINUTES = 15;

export async function POST(request: NextRequest) {
  if (!sessionConfigured()) return fail("ระบบยังไม่ได้ตั้งค่า", 503);
  const body = await request.json().catch(() => ({}));
  const code = String(body.employeeCode ?? "").trim().toUpperCase().slice(0, 40);
  const password = String(body.password ?? "").slice(0, 200);
  const { employees, attempts } = await collections();

  const prior = await attempts.findOne({ _id: code });
  if (prior?.lockedUntil && prior.lockedUntil > new Date()) return fail(`ลองผิดหลายครั้งเกินไป กรุณารอ ${LOCK_MINUTES} นาทีแล้วลองใหม่`, 429);

  const employee = code ? await employees.findOne({ code }) : null;
  if (!verifyPassword(password, employee?.passwordHash) || !employee || !employee.active) {
    const count = (prior?.lockedUntil && prior.lockedUntil <= new Date() ? 0 : prior?.count ?? 0) + 1;
    const lockedUntil = count >= MAX_FAILURES ? new Date(Date.now() + LOCK_MINUTES * 60_000) : undefined;
    await attempts.updateOne(
      { _id: code },
      { $set: { count: lockedUntil ? 0 : count, expiresAt: new Date(Date.now() + 60 * 60_000), ...(lockedUntil ? { lockedUntil } : {}) } },
      { upsert: true },
    );
    await appAudit({ code: code || "?", firstName: "", lastName: "" }, "app.loginfail", code.slice(0, 40));
    return fail("รหัสพนักงานหรือรหัสผ่านไม่ถูกต้อง", 401);
  }
  await attempts.deleteOne({ _id: code });
  await appAudit(employee, "app.login");
  return ok({
    token: createEmployeeSession(employee._id, employee.passwordHash!, API_TOKEN_TTL),
    mustChangePassword: Boolean(employee.mustChangePassword),
  });
}
