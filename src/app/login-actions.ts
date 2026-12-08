"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { appAudit, managerAudit } from "@/lib/audit";
import { setEmployeeCookie } from "@/lib/current-employee";
import { setManagerCookie } from "@/lib/current-manager";
import { MANAGER_SESSION } from "@/lib/manager-session";
import { EMPLOYEE_SESSION, sessionConfigured } from "@/lib/employee-activity-store";
import { collections } from "@/lib/mongodb";
import { verifyPassword } from "@/lib/password";

const MAX_FAILURES = 5;
const LOCK_MINUTES = 15;

export async function loginEmployee(_previous: string, formData: FormData): Promise<string> {
  if (!sessionConfigured()) return "ระบบยังไม่ได้ตั้งค่า WORK_HR_SESSION_SECRET กรุณาแจ้งผู้ดูแลระบบ";
  const code = String(formData.get("employeeCode") ?? "").trim().toUpperCase().slice(0, 40);
  const password = String(formData.get("password") ?? "").slice(0, 200);
  const { employees, attempts } = await collections();

  // Throttle per code (unknown codes too, so this doesn't reveal which accounts exist).
  const prior = await attempts.findOne({ _id: code });
  if (prior?.lockedUntil && prior.lockedUntil > new Date()) return `ลองผิดหลายครั้งเกินไป กรุณารอ ${LOCK_MINUTES} นาทีแล้วลองใหม่`;

  const employee = code ? await employees.findOne({ code }) : null;
  // verifyPassword always runs one scrypt, so timing doesn't reveal valid codes.
  if (!verifyPassword(password, employee?.passwordHash) || !employee || !employee.active) {
    const count = (prior?.lockedUntil && prior.lockedUntil <= new Date() ? 0 : prior?.count ?? 0) + 1;
    const lockedUntil = count >= MAX_FAILURES ? new Date(Date.now() + LOCK_MINUTES * 60_000) : undefined;
    await attempts.updateOne(
      { _id: code },
      { $set: { count: lockedUntil ? 0 : count, expiresAt: new Date(Date.now() + 60 * 60_000), ...(lockedUntil ? { lockedUntil } : {}) } },
      { upsert: true },
    );
    await appAudit({ code: code || "?", firstName: "", lastName: "" }, "app.loginfail", code.slice(0, 40));
    return "รหัสพนักงานหรือรหัสผ่านไม่ถูกต้อง";
  }

  await attempts.deleteOne({ _id: code });
  await appAudit(employee, "app.login");
  await setEmployeeCookie(employee._id, employee.passwordHash!);
  redirect(employee.mustChangePassword ? "/change-password" : "/home");
}

export async function logoutEmployee() {
  (await cookies()).delete(EMPLOYEE_SESSION);
  redirect("/");
}

/** HR / executive sign-in with the same username and password as the dashboard. */
export async function loginManager(_previous: string, formData: FormData): Promise<string> {
  if (!sessionConfigured()) return "ระบบยังไม่ได้ตั้งค่า WORK_HR_SESSION_SECRET กรุณาแจ้งผู้ดูแลระบบ";
  const username = String(formData.get("username") ?? "").trim().toLowerCase().slice(0, 60);
  const password = String(formData.get("password") ?? "").slice(0, 200);
  const { users, attempts } = await collections();
  const key = `mgr:${username}`;

  const prior = await attempts.findOne({ _id: key });
  if (prior?.lockedUntil && prior.lockedUntil > new Date()) return `ลองผิดหลายครั้งเกินไป กรุณารอ ${LOCK_MINUTES} นาทีแล้วลองใหม่`;

  const user = username ? await users.findOne({ _id: username }) : null;
  if (!verifyPassword(password, user?.passwordHash) || !user) {
    const count = (prior?.lockedUntil && prior.lockedUntil <= new Date() ? 0 : prior?.count ?? 0) + 1;
    const lockedUntil = count >= MAX_FAILURES ? new Date(Date.now() + LOCK_MINUTES * 60_000) : undefined;
    await attempts.updateOne(
      { _id: key },
      { $set: { count: lockedUntil ? 0 : count, expiresAt: new Date(Date.now() + 60 * 60_000), ...(lockedUntil ? { lockedUntil } : {}) } },
      { upsert: true },
    );
    await managerAudit({ id: username || "unknown", name: "ยังไม่ได้เข้าสู่ระบบ" }, "login.fail", username || "(ว่าง)", "แอปมือถือ");
    return "ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง";
  }

  await attempts.deleteOne({ _id: key });
  await managerAudit({ id: user._id, name: user.name }, "login.success", user._id, "แอปมือถือ");
  await setManagerCookie(user._id, user.passwordHash);
  redirect("/m");
}

export async function logoutManager() {
  (await cookies()).delete(MANAGER_SESSION);
  redirect("/");
}
