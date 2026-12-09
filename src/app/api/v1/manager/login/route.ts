import { type NextRequest } from "next/server";
import { MANAGER_API_TTL, fail, ok } from "@/lib/api-auth";
import { managerAudit } from "@/lib/audit";
import { sessionConfigured } from "@/lib/employee-activity-store";
import { createManagerSession } from "@/lib/manager-session";
import { collections } from "@/lib/mongodb";
import { verifyPassword } from "@/lib/password";

const MAX_FAILURES = 5;
const LOCK_MINUTES = 15;

/** Body: { username, password } → { token, name, role }. Same accounts and lockout as the dashboard / manager web app. */
export async function POST(request: NextRequest) {
  if (!sessionConfigured()) return fail("ระบบยังไม่ได้ตั้งค่า", 503);
  const body = await request.json().catch(() => ({}));
  const username = String(body.username ?? "").trim().toLowerCase().slice(0, 60);
  const password = String(body.password ?? "").slice(0, 200);
  const { users, attempts } = await collections();
  const key = `mgr:${username}`;

  const prior = await attempts.findOne({ _id: key });
  if (prior?.lockedUntil && prior.lockedUntil > new Date()) return fail(`ลองผิดหลายครั้งเกินไป กรุณารอ ${LOCK_MINUTES} นาทีแล้วลองใหม่`, 429);

  const user = username ? await users.findOne({ _id: username }) : null;
  if (!verifyPassword(password, user?.passwordHash) || !user) {
    const count = (prior?.lockedUntil && prior.lockedUntil <= new Date() ? 0 : prior?.count ?? 0) + 1;
    const lockedUntil = count >= MAX_FAILURES ? new Date(Date.now() + LOCK_MINUTES * 60_000) : undefined;
    await attempts.updateOne(
      { _id: key },
      { $set: { count: lockedUntil ? 0 : count, expiresAt: new Date(Date.now() + 60 * 60_000), ...(lockedUntil ? { lockedUntil } : {}) } },
      { upsert: true },
    );
    await managerAudit({ id: username || "unknown", name: "ยังไม่ได้เข้าสู่ระบบ" }, "login.fail", username || "(ว่าง)", "แอป Flutter");
    return fail("ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง", 401);
  }
  await attempts.deleteOne({ _id: key });
  await managerAudit({ id: user._id, name: user.name }, "login.success", user._id, "แอป Flutter");
  return ok({ token: createManagerSession(user._id, user.passwordHash, MANAGER_API_TTL), name: user.name, role: user.role });
}
