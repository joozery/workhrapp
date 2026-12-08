import "server-only";
import { type NextRequest, NextResponse } from "next/server";
import { verifyEmployeeSession } from "./employee-activity-store";
import { collections, type BranchDoc, type EmployeeDoc } from "./mongodb";

export const API_TOKEN_TTL = 60 * 60 * 24 * 30;
export type ApiEmployee = Omit<EmployeeDoc, "passwordHash"> & { branch: BranchDoc | undefined };

export const ok = (data: unknown, status = 200) => NextResponse.json(data, { status, headers: { "Cache-Control": "no-store" } });
export const fail = (error: string, status = 400) => ok({ error }, status);

/** Employee for `Authorization: Bearer <token>` (same signed token format as the web cookie, 30-day lifetime). */
export async function apiEmployee(request: NextRequest): Promise<ApiEmployee | undefined> {
  const header = request.headers.get("authorization") ?? "";
  const token = header.startsWith("Bearer ") ? header.slice(7).trim() : undefined;
  const session = await verifyEmployeeSession(token);
  if (!session) return undefined;
  const { employees, branches } = await collections();
  const doc = await employees.findOne({ _id: session.employee }, { projection: { passwordHash: 0 } });
  if (!doc) return undefined;
  return { ...doc, branch: (await branches.findOne({ _id: doc.branchId })) ?? undefined };
}

export const publicEmployee = (e: ApiEmployee) => ({
  id: e._id, code: e.code, firstName: e.firstName, lastName: e.lastName, position: e.position,
  branch: e.branch?.name ?? "", mustChangePassword: Boolean(e.mustChangePassword), pdpaConsent: Boolean(e.pdpaConsent),
});
