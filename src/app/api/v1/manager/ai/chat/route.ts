import { type NextRequest } from "next/server";
import { apiManager, fail, ok } from "@/lib/api-auth";
import { chatAs } from "@/lib/manager-ai";

/** POST { history: [{role: "user"|"assistant", content}], question } → { answer } (counts as one AI call). */
export async function POST(request: NextRequest) {
  const me = await apiManager(request);
  if (!me) return fail("กรุณาเข้าสู่ระบบใหม่", 401);
  const b = await request.json().catch(() => ({}));
  const history = Array.isArray(b.history) ? b.history.map((t: { role?: unknown; content?: unknown }) => ({ role: String(t?.role ?? ""), content: String(t?.content ?? "") })) : [];
  const r = await chatAs(me, history, String(b.question ?? ""));
  return r.error ? fail(r.error, 409) : ok({ answer: r.answer });
}
