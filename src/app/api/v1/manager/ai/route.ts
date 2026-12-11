import { type NextRequest } from "next/server";
import { apiManager, fail, ok } from "@/lib/api-auth";
import { aiSettings, removeAiProviderAs, saveAiProviderAs, setAiOptionsAs } from "@/lib/manager-ai";

/** AI provider settings (executives only). Keys are never returned, only masks. */
export async function GET(request: NextRequest) {
  const me = await apiManager(request);
  if (!me) return fail("กรุณาเข้าสู่ระบบใหม่", 401);
  if (me.role !== "executive") return fail("เฉพาะผู้บริหารเท่านั้น", 403);
  return ok(await aiSettings());
}

/** POST { action: "save", provider, apiKey, model? } | { action: "options", active, limit } | { action: "remove", provider } */
export async function POST(request: NextRequest) {
  const me = await apiManager(request);
  if (!me) return fail("กรุณาเข้าสู่ระบบใหม่", 401);
  const b = await request.json().catch(() => ({}));
  const error = b.action === "save" ? await saveAiProviderAs(me, String(b.provider ?? ""), String(b.apiKey ?? ""), String(b.model ?? ""))
    : b.action === "remove" ? await removeAiProviderAs(me, String(b.provider ?? ""))
    : b.action === "options" ? await setAiOptionsAs(me, String(b.active ?? ""), Number(b.limit))
    : "ข้อมูลไม่ถูกต้อง";
  return error ? fail(error, 409) : ok(await aiSettings());
}
