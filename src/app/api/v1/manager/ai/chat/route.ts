import { type NextRequest } from "next/server";
import { apiManager, fail, ok } from "@/lib/api-auth";
import { chatAs, deleteChatAs, listChatsAs, loadChatAs } from "@/lib/manager-ai";

/** GET → { chats: [{id, title, updatedAt}] } · GET ?id= → { messages: [{role, content}] } (own chats only, kept 30 days). */
export async function GET(request: NextRequest) {
  const me = await apiManager(request);
  if (!me) return fail("กรุณาเข้าสู่ระบบใหม่", 401);
  const id = request.nextUrl.searchParams.get("id");
  return ok(id ? { messages: await loadChatAs(me, id) } : { chats: await listChatsAs(me) });
}

/** POST { chatId?, question } → { chatId, answer } (counts as one AI call). */
export async function POST(request: NextRequest) {
  const me = await apiManager(request);
  if (!me) return fail("กรุณาเข้าสู่ระบบใหม่", 401);
  const b = await request.json().catch(() => ({}));
  const r = await chatAs(me, String(b.chatId ?? ""), String(b.question ?? ""));
  return r.error ? fail(r.error, 409) : ok({ chatId: r.chatId, answer: r.answer });
}

/** DELETE ?id= → deletes one of the caller's chats. */
export async function DELETE(request: NextRequest) {
  const me = await apiManager(request);
  if (!me) return fail("กรุณาเข้าสู่ระบบใหม่", 401);
  await deleteChatAs(me, request.nextUrl.searchParams.get("id") ?? "");
  return ok({ ok: true });
}
