import "server-only";
import { canSeePay } from "./current-manager";
import { collections } from "./mongodb";

export const FIELDS = ["prefix", "firstName", "lastName", "nickname", "position", "branchId", "startDate", "phone", "dayOff", "shiftStart", "shiftEnd", "salary", "positionAllowance", "code", "password"] as const;

/** Builds the FormData the shared saveEmployeeAs expects from a JSON body. Roles that can't see pay keep the stored (or zero) salary. */
export async function employeeForm(role: "hr" | "executive", b: Record<string, unknown>, id?: string): Promise<FormData> {
  const f = new FormData();
  for (const k of FIELDS) f.set(k, String(b[k] ?? ""));
  if (id) { f.set("id", id); if (b.active !== false) f.set("active", "on"); }
  if (!(await canSeePay(role))) {
    const old = id ? await (await collections()).employees.findOne({ _id: id }, { projection: { salary: 1, positionAllowance: 1 } }) : null;
    f.set("salary", String(old?.salary ?? 0));
    f.set("positionAllowance", String(old?.positionAllowance ?? 0));
  }
  return f;
}
