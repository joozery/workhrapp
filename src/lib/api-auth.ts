import "server-only";
import { io } from "next/cache";
import { type NextRequest, NextResponse } from "next/server";
import { verifyEmployeeSession } from "./employee-activity-store";
import { managerTag, readManagerSession } from "./manager-session";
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

export const MANAGER_API_TTL = 60 * 60 * 12;
export type ApiManager = { id: string; name: string; role: "hr" | "executive" };

/** HR / executive for `Authorization: Bearer <token>` (manager session format, 12-hour lifetime; re-checked against the DB like the web cookie). */
export async function apiManager(request: NextRequest): Promise<ApiManager | undefined> {
  const header = request.headers.get("authorization") ?? "";
  const token = header.startsWith("Bearer ") ? header.slice(7).trim() : undefined;
  await io(); // reads the clock (expiry): keep it out of the prerendered static shell
  const session = readManagerSession(token);
  if (!session) return undefined;
  const { users } = await collections();
  const user = await users.findOne({ _id: session.user });
  if (!user || managerTag(user.passwordHash) !== session.tag) return undefined;
  return { id: user._id, name: user.name, role: user.role };
}
