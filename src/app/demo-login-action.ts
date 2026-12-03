"use server";

import { cookies } from "next/headers";
import { createEmployeeSession, EMPLOYEE_SESSION, SESSION_TTL } from "@/lib/employee-activity-store";
import { redirect } from "next/navigation";
import { CURRENT_EMPLOYEE_ID, DEMO_EMPLOYEE_PASSWORD, getEmployee } from "@/lib/mock";

export async function loginDemoEmployee(_previousError: string, formData: FormData): Promise<string> {
  const code = formData.get("employeeCode");
  const password = formData.get("password");
  const employee = getEmployee(CURRENT_EMPLOYEE_ID);

  if (typeof code !== "string" || code.trim().toUpperCase() !== employee.code || password !== DEMO_EMPLOYEE_PASSWORD) {
    return "รหัสพนักงานหรือรหัสผ่านไม่ถูกต้อง";
  }

  const cookieStore = await cookies();
  cookieStore.set(EMPLOYEE_SESSION, createEmployeeSession(employee.id), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.WORK_HR_ORIGIN?.startsWith("https://") ?? false,
    path: "/",
    maxAge: SESSION_TTL,
  });
  redirect("/home");
}
