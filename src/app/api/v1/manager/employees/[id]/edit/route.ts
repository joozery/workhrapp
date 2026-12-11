import { type NextRequest } from "next/server";
import { apiManager, fail, ok } from "@/lib/api-auth";
import { canSeePay } from "@/lib/current-manager";
import { saveEmployeeAs } from "@/lib/manager-create";
import { employeeForm } from "@/lib/manager-employee-form";
import { collections } from "@/lib/mongodb";

/** GET → the raw editable fields (salary only if the role may see pay). */
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const me = await apiManager(request);
  if (!me) return fail("กรุณาเข้าสู่ระบบใหม่", 401);
  const { id } = await params;
  const e = await (await collections()).employees.findOne({ _id: id }, { projection: { passwordHash: 0, documents: 0 } });
  if (!e) return fail("ไม่พบพนักงาน", 404);
  return ok({
    id, code: e.code, prefix: e.prefix, firstName: e.firstName, lastName: e.lastName, nickname: e.nickname ?? "", position: e.position, branchId: e.branchId,
    startDate: e.startDate, phone: e.phone ?? "", dayOff: e.dayOff, shiftStart: e.shiftStart ?? "", shiftEnd: e.shiftEnd ?? "", active: e.active,
    department: e.department ?? "", idCard: e.idCard ?? "", bankName: e.bankName ?? "", bankAccount: e.bankAccount ?? "",
    emergencyName: e.emergencyName ?? "", emergencyPhone: e.emergencyPhone ?? "", emergencyRelation: e.emergencyRelation ?? "",
    ...((await canSeePay(me.role)) ? { salary: e.salary, positionAllowance: e.positionAllowance, diligenceAllowance: e.diligenceAllowance ?? 0 } : {}),
  });
}

/** PUT the same fields (+ active) → saves. */
export async function PUT(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const me = await apiManager(request);
  if (!me) return fail("กรุณาเข้าสู่ระบบใหม่", 401);
  const { id } = await params;
  const b = await request.json().catch(() => ({}));
  const error = await saveEmployeeAs(me, await employeeForm(me.role, b, id), "แอป Flutter");
  return error ? fail(error, 409) : ok({ ok: true });
}
