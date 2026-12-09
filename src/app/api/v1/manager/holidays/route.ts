import { type NextRequest } from "next/server";
import { apiManager, fail, ok } from "@/lib/api-auth";
import { todayBangkok } from "@/lib/attendance";
import { managerAudit } from "@/lib/audit";
import { collections } from "@/lib/mongodb";

const isDate = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v));

/** GET → { today, rows[] } for this year and next, same range as /m/holidays. */
export async function GET(request: NextRequest) {
  if (!(await apiManager(request))) return fail("กรุณาเข้าสู่ระบบใหม่", 401);
  const today = todayBangkok();
  const year = Number(today.slice(0, 4));
  const { holidays } = await collections();
  const rows = await holidays.find({ _id: { $gte: `${year}-01-01`, $lte: `${year + 1}-12-31` } }).sort({ _id: 1 }).toArray();
  return ok({ today, rows: rows.map((h) => ({ date: h._id, name: h.name })) });
}

/** POST { date, name } (upsert). */
export async function POST(request: NextRequest) {
  const me = await apiManager(request);
  if (!me) return fail("กรุณาเข้าสู่ระบบใหม่", 401);
  const b = await request.json().catch(() => ({}));
  const date = String(b.date ?? "").trim(), name = String(b.name ?? "").trim();
  if (!isDate(date)) return fail("กรุณาเลือกวันที่");
  if (!name || name.length > 80) return fail("กรุณาระบุชื่อวันหยุด (ไม่เกิน 80 ตัวอักษร)");
  const { holidays } = await collections();
  await holidays.updateOne({ _id: date }, { $set: { name } }, { upsert: true });
  await managerAudit(me, "holiday.save", date, `${name} · แอป Flutter`);
  return ok({ ok: true });
}

/** DELETE ?date= */
export async function DELETE(request: NextRequest) {
  const me = await apiManager(request);
  if (!me) return fail("กรุณาเข้าสู่ระบบใหม่", 401);
  const date = request.nextUrl.searchParams.get("date") ?? "";
  const { holidays } = await collections();
  if (!(await holidays.deleteOne({ _id: date })).deletedCount) return fail("ไม่พบวันหยุดนี้", 404);
  await managerAudit(me, "holiday.delete", date, "แอป Flutter");
  return ok({ ok: true });
}
