import { type NextRequest } from "next/server";
import { apiEmployee, fail, ok } from "@/lib/api-auth";
import { punchesFor } from "@/lib/employee-activity-store";
import { noticesFor } from "@/lib/employee-notices";
import { collections, isDuplicateKey } from "@/lib/mongodb";

export async function GET(request: NextRequest) {
  const me = await apiEmployee(request);
  if (!me) return fail("unauthorized", 401);
  const notices = await noticesFor(me._id, await punchesFor(me._id));
  return ok({ unread: notices.filter(n => !n.read).length, notices });
}

/** POST — mark every current notice as read, or just one with { id }. */
export async function POST(request: NextRequest) {
  const me = await apiEmployee(request);
  if (!me) return fail("unauthorized", 401);
  const one = await request.json().then((b: { id?: unknown }) => (typeof b?.id === "string" ? b.id : "")).catch(() => "");
  const unread = (await noticesFor(me._id, await punchesFor(me._id))).filter(n => !n.read && (!one || n.id === one));
  if (unread.length) {
    const { readNotices } = await collections();
    await readNotices.bulkWrite(unread.map(n => ({
      updateOne: { filter: { employee: me._id, id: n.id }, update: { $setOnInsert: { employee: me._id, id: n.id } }, upsert: true },
    })), { ordered: false }).catch(e => { if (!isDuplicateKey(e)) throw e; });
  }
  return ok({ ok: true });
}
