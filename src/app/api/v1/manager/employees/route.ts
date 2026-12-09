import { type NextRequest } from "next/server";
import { employeeForm } from "@/lib/manager-employee-form";
import { saveEmployeeAs } from "@/lib/manager-create";
import { apiManager, fail, ok } from "@/lib/api-auth";
import { activeStaff, fullName } from "@/lib/manager-data";

/** GET ?q=&branch= → active staff list with branch chips, same filter as /m/employees. */
export async function GET(request: NextRequest) {
  if (!(await apiManager(request))) return fail("กรุณาเข้าสู่ระบบใหม่", 401);
  const sp = request.nextUrl.searchParams;
  const q = (sp.get("q") ?? "").trim().toLowerCase().slice(0, 60);
  const { staff, branchOf, branchList } = await activeStaff();
  const branch = branchList.some((b) => b._id === sp.get("branch")) ? sp.get("branch")! : undefined;
  const shown = staff.filter((e) => (!branch || e.branchId === branch) && (!q || [e.code, e.firstName, e.lastName, e.nickname, e.position].some((v) => v?.toLowerCase().includes(q))));
  return ok({
    total: staff.length,
    branches: branchList.map((b) => ({ id: b._id, name: b.name })),
    rows: shown.map((e) => ({ id: e._id, name: fullName(e), code: e.code, position: e.position, branch: branchOf.get(e.branchId)?.name ?? "", nickname: e.nickname ?? "", ini: (e.nickname || e.firstName), photo: Boolean(e.photo) })),
  });
}

/** POST { code, password, prefix, firstName, lastName, nickname?, position, branchId, startDate, phone?, dayOff, shiftStart?, shiftEnd?, salary?, positionAllowance? } */
export async function POST(request: NextRequest) {
  const me = await apiManager(request);
  if (!me) return fail("กรุณาเข้าสู่ระบบใหม่", 401);
  const b = await request.json().catch(() => ({}));
  const error = await saveEmployeeAs(me, await employeeForm(me.role, b), "แอป Flutter");
  return error ? fail(error, 409) : ok({ ok: true });
}
