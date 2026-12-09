import { type NextRequest } from "next/server";
import { apiEmployee, fail, ok } from "@/lib/api-auth";
import { todayBangkok } from "@/lib/attendance";
import { appAudit } from "@/lib/audit";
import { collections } from "@/lib/mongodb";

/** POST {text} — one report per day; saving again the same day replaces it (no file attachment over the API yet). */
export async function POST(request: NextRequest) {
  const me = await apiEmployee(request);
  if (!me) return fail("unauthorized", 401);
  const b = await request.json().catch(() => ({}));
  const text = String(b.text ?? "").trim().slice(0, 1500);
  if (text.length < 3) return fail("กรุณาเขียนสรุปงานของวันนี้");
  const date = todayBangkok();
  const { dailyReports } = await collections();
  const now = new Date().toISOString();
  await dailyReports.updateOne({ _id: `${me._id}|${date}` }, { $set: { employee: me._id, date, text, updatedAt: now }, $setOnInsert: { createdAt: now } }, { upsert: true });
  await appAudit(me, "app.report", date);
  return ok({ ok: true });
}
