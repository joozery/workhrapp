import { type NextRequest } from "next/server";
import { apiManager, fail, ok } from "@/lib/api-auth";
import { saveBranchAs } from "@/lib/manager-admin-ops";
import { collections } from "@/lib/mongodb";

/** GET → branches with headcount and commission %, same as /m/settings/branches. */
export async function GET(request: NextRequest) {
  if (!(await apiManager(request))) return fail("กรุณาเข้าสู่ระบบใหม่", 401);
  const { branches, employees } = await collections();
  const [list, counts] = await Promise.all([branches.find().sort({ _id: 1 }).toArray(), employees.aggregate<{ _id: string; n: number }>([{ $match: { active: true } }, { $group: { _id: "$branchId", n: { $sum: 1 } } }]).toArray()]);
  const n = new Map(counts.map((c) => [c._id, c.n]));
  return ok({ rows: list.map((b) => ({ id: b._id, name: b.name, commissionPercent: Math.round(b.commissionRate * 10000) / 100, staff: n.get(b._id) ?? 0 })) });
}

/** POST { id?, name, commissionPercent } (no id = new branch). */
export async function POST(request: NextRequest) {
  const me = await apiManager(request);
  if (!me) return fail("กรุณาเข้าสู่ระบบใหม่", 401);
  const b = await request.json().catch(() => ({}));
  const f = new FormData();
  for (const k of ["id", "name", "commissionPercent"]) f.set(k, String(b[k] ?? ""));
  const error = await saveBranchAs(me, f, "แอป Flutter");
  return error ? fail(error, 409) : ok({ ok: true });
}
