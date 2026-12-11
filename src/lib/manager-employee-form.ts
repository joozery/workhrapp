import "server-only";
import { canSeePay } from "./current-manager";
import { collections } from "./mongodb";

export const FIELDS = ["prefix", "firstName", "lastName", "nickname", "position", "branchId", "startDate", "phone", "dayOff", "shiftStart", "shiftEnd", "salary", "positionAllowance", "diligenceAllowance", "code", "password"] as const;

/** Builds the FormData the shared saveEmployeeAs expects from a JSON body. Roles that can't see pay keep the stored (or zero) salary. */
export async function employeeForm(role: "hr" | "executive", b: Record<string, unknown>, id?: string): Promise<FormData> {
  const f = new FormData();
  for (const k of FIELDS) f.set(k, String(b[k] ?? ""));
  for (const k of ["department", "idCard", "bankName", "bankAccount", "emergencyName", "emergencyPhone", "emergencyRelation"]) if (b[k] !== undefined) f.set(k, String(b[k]));
  if (id) { f.set("id", id); if (b.active !== false) f.set("active", "on"); }
  const seesPay = await canSeePay(role);
  // Without pay access, or when an older client omits the field, keep what is stored.
  if (!seesPay || (id && b.diligenceAllowance === undefined)) {
    const old = id ? await (await collections()).employees.findOne({ _id: id }, { projection: { salary: 1, positionAllowance: 1, diligenceAllowance: 1 } }) : null;
    if (!seesPay) {
      f.set("salary", String(old?.salary ?? 0));
      f.set("positionAllowance", String(old?.positionAllowance ?? 0));
    }
    if (!seesPay || b.diligenceAllowance === undefined) f.set("diligenceAllowance", String(old?.diligenceAllowance ?? 0));
  }
  return f;
}
