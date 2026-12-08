import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { EMPLOYEE_SESSION, SESSION_TTL, createEmployeeSession, verifyEmployeeSession } from "./employee-activity-store";
import { collections, type BranchDoc, type EmployeeDoc } from "./mongodb";

export type CurrentEmployee = Omit<EmployeeDoc, "passwordHash"> & { branch: BranchDoc | undefined };

export async function setEmployeeCookie(employeeId: string, passwordHash: string) {
  (await cookies()).set(EMPLOYEE_SESSION, createEmployeeSession(employeeId, passwordHash), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production" && (process.env.VERCEL === "1" || (process.env.WORK_HR_ORIGIN?.startsWith("https://") ?? false)),
    path: "/",
    maxAge: SESSION_TTL,
  });
}

/** The signed-in employee (without the password hash), or undefined. Memoised per request. */
export const getCurrentEmployee = cache(async (): Promise<CurrentEmployee | undefined> => {
  const session = await verifyEmployeeSession((await cookies()).get(EMPLOYEE_SESSION)?.value);
  if (!session) return undefined;
  const { employees, branches } = await collections();
  const doc = await employees.findOne({ _id: session.employee }, { projection: { passwordHash: 0 } });
  if (!doc) return undefined;
  return { ...doc, branch: (await branches.findOne({ _id: doc.branchId })) ?? undefined };
});

/** Use in every page, layout and Server Action: hiding a link is not authorization. */
export async function requireEmployee(opts: { allowPasswordChange?: boolean } = {}) {
  const employee = await getCurrentEmployee();
  if (!employee) redirect("/");
  if (employee.mustChangePassword && !opts.allowPasswordChange) redirect("/change-password");
  return employee;
}
