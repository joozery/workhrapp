import { type NextRequest } from "next/server";
import { apiManager, fail, ok } from "@/lib/api-auth";
import { addRecordAs, listRecords } from "@/lib/manager-hr-ops";

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const me = await apiManager(request);
  if (!me) return fail("กรุณาเข้าสู่ระบบใหม่", 401);
  const { id } = await params;
  return ok({ rows: await listRecords(id) });
}

/** POST { kind: appraisal|warning|note, date, text, score? } */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const me = await apiManager(request);
  if (!me) return fail("กรุณาเข้าสู่ระบบใหม่", 401);
  const { id } = await params;
  const b = await request.json().catch(() => ({}));
  const error = await addRecordAs(me, id, String(b.kind ?? ""), String(b.date ?? ""), String(b.text ?? ""), b.score);
  return error ? fail(error, 409) : ok({ ok: true });
}
