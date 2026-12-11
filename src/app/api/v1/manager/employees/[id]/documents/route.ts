import { type NextRequest } from "next/server";
import { apiManager, fail, ok } from "@/lib/api-auth";
import { addDocumentAs, deleteDocumentAs, listDocuments } from "@/lib/manager-hr-ops";

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const me = await apiManager(request);
  if (!me) return fail("กรุณาเข้าสู่ระบบใหม่", 401);
  const { id } = await params;
  return ok({ rows: await listDocuments(id) });
}

/** POST multipart { kind, title?, file } */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const me = await apiManager(request);
  if (!me) return fail("กรุณาเข้าสู่ระบบใหม่", 401);
  const { id } = await params;
  const form = await request.formData().catch(() => undefined);
  if (!form) return fail("ข้อมูลไม่ถูกต้อง");
  const f = form.get("file");
  const error = await addDocumentAs(me, id, String(form.get("kind") ?? ""), String(form.get("title") ?? ""), f instanceof File && f.size > 0 ? f : undefined);
  return error ? fail(error, 409) : ok({ ok: true });
}

/** DELETE ?doc=<docId> */
export async function DELETE(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const me = await apiManager(request);
  if (!me) return fail("กรุณาเข้าสู่ระบบใหม่", 401);
  const { id } = await params;
  const error = await deleteDocumentAs(me, id, request.nextUrl.searchParams.get("doc") ?? "");
  return error ? fail(error, 409) : ok({ ok: true });
}
