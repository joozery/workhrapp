import { randomBytes } from "node:crypto";
import { type NextRequest } from "next/server";
import { apiManager, fail, ok } from "@/lib/api-auth";
import { managerAudit } from "@/lib/audit";
import { collections } from "@/lib/mongodb";
import { sendPush } from "@/lib/push";

/** GET → { rows[] } latest 30, same as /m/announcements. */
export async function GET(request: NextRequest) {
  if (!(await apiManager(request))) return fail("กรุณาเข้าสู่ระบบใหม่", 401);
  const { announcements } = await collections();
  const rows = await announcements.find({}).sort({ createdAt: -1 }).limit(30).toArray();
  return ok({ rows: rows.map((a) => ({ id: a._id, title: a.title, body: a.body, at: a.createdAt.slice(0, 10) })) });
}

/** POST { title, body } → posts to every employee (with push). */
export async function POST(request: NextRequest) {
  const me = await apiManager(request);
  if (!me) return fail("กรุณาเข้าสู่ระบบใหม่", 401);
  const b = await request.json().catch(() => ({}));
  const t = String(b.title ?? "").trim(), body = String(b.body ?? "").trim().slice(0, 2000);
  if (!t || t.length > 100) return fail("กรุณาระบุหัวข้อ (ไม่เกิน 100 ตัวอักษร)");
  if (!body) return fail("กรุณาระบุรายละเอียด");
  const { announcements } = await collections();
  await announcements.insertOne({ _id: `a${Date.now().toString(36)}${randomBytes(3).toString("hex")}`, title: t, body, createdBy: me.id, createdAt: new Date().toISOString() });
  await sendPush("all", `ข่าวสาร: ${t}`, body.slice(0, 120));
  await managerAudit(me, "announcement.create", t, "แอป Flutter");
  return ok({ ok: true });
}

/** DELETE ?id= */
export async function DELETE(request: NextRequest) {
  const me = await apiManager(request);
  if (!me) return fail("กรุณาเข้าสู่ระบบใหม่", 401);
  const id = request.nextUrl.searchParams.get("id") ?? "";
  const { announcements } = await collections();
  if (!id || !(await announcements.deleteOne({ _id: id })).deletedCount) return fail("ไม่พบข่าวนี้", 404);
  await managerAudit(me, "announcement.delete", id, "แอป Flutter");
  return ok({ ok: true });
}
