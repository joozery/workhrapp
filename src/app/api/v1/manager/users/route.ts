import { type NextRequest } from "next/server";
import { apiManager, fail, ok } from "@/lib/api-auth";
import { deleteUserAs, saveUserAs } from "@/lib/manager-admin-ops";
import { collections } from "@/lib/mongodb";

/** Executives only. GET → dashboard users. */
export async function GET(request: NextRequest) {
  const me = await apiManager(request);
  if (!me) return fail("กรุณาเข้าสู่ระบบใหม่", 401);
  if (me.role !== "executive") return fail("เฉพาะผู้บริหารเท่านั้น", 403);
  const list = await (await collections()).users.find({}, { projection: { passwordHash: 0 } }).sort({ _id: 1 }).toArray();
  return ok({ me: me.id, rows: list.map((u) => ({ id: u._id, name: u.name, role: u.role })) });
}

/** POST { id? (edit) | username (new), name, role, password? } */
export async function POST(request: NextRequest) {
  const me = await apiManager(request);
  if (!me) return fail("กรุณาเข้าสู่ระบบใหม่", 401);
  const b = await request.json().catch(() => ({}));
  const f = new FormData();
  for (const k of ["id", "username", "name", "role", "password"]) f.set(k, String(b[k] ?? ""));
  const error = await saveUserAs(me, f, "แอป Flutter");
  return error ? fail(error, 409) : ok({ ok: true });
}

/** DELETE ?id= */
export async function DELETE(request: NextRequest) {
  const me = await apiManager(request);
  if (!me) return fail("กรุณาเข้าสู่ระบบใหม่", 401);
  const error = await deleteUserAs(me, request.nextUrl.searchParams.get("id") ?? "", "แอป Flutter");
  return error ? fail(error, 409) : ok({ ok: true });
}
