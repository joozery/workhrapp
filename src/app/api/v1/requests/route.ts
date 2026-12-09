import { type NextRequest } from "next/server";
import { apiEmployee, fail, ok } from "@/lib/api-auth";
import { addDays, todayBangkok } from "@/lib/attendance";
import { appAudit } from "@/lib/audit";
import { collections } from "@/lib/mongodb";

const newId = () => `rq-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;

export async function GET(request: NextRequest) {
  const me = await apiEmployee(request);
  if (!me) return fail("unauthorized", 401);
  const { requests } = await collections();
  const rows = await requests.find({ employee: me._id }).sort({ createdAt: -1 }).limit(50).toArray();
  return ok({ requests: rows.map(r => ({ id: r._id, kind: r.kind, status: r.status, createdAt: r.createdAt, amount: r.amount, note: r.note, certKind: r.certKind, purpose: r.purpose, month: r.month, fixDate: r.fixDate, fixIn: r.fixIn, fixOut: r.fixOut, decisionNote: (r as { decisionNote?: string }).decisionNote })) });
}

/** Body: { kind: "advance"|"certificate"|"slip"|"punch", ...fields } */
export async function POST(request: NextRequest) {
  const me = await apiEmployee(request);
  if (!me) return fail("unauthorized", 401);
  if (me.mustChangePassword) return fail("กรุณาเปลี่ยนรหัสผ่านก่อน", 403);
  const b = await request.json().catch(() => ({}));
  const { requests, settings } = await collections();
  const base = { _id: newId(), employee: me._id, status: "pending" as const, createdAt: new Date().toISOString() };

  if (b.kind === "advance") {
    const amount = Number(b.amount);
    const note = String(b.note ?? "").trim().slice(0, 300);
    if (!Number.isInteger(amount) || amount < 100) return fail("จำนวนเงินต้องเป็นจำนวนเต็มตั้งแต่ 100 บาทขึ้นไป");
    if (amount > me.salary) return fail("ขอเบิกได้ไม่เกินเงินเดือนของคุณ");
    const pct = await settings.findOne({ _id: "work" }).then(d => (typeof d?.advanceLimitPct === "number" ? d.advanceLimitPct : 50));
    const month = todayBangkok().slice(0, 7);
    const monthRows = await requests.find({ employee: me._id, kind: "advance", status: { $in: ["pending", "approved"] }, createdAt: { $gte: `${month}-01`, $lt: `${month}-32` } }, { projection: { amount: 1 } }).toArray();
    const room = Math.max(0, Math.floor((me.salary * pct) / 100) - monthRows.reduce((s, r) => s + (r.amount ?? 0), 0));
    if (amount > room) return fail(`เกินวงเงินเบิกล่วงหน้าของเดือนนี้ (เหลือ ${room.toLocaleString("th-TH")} บาท)`);
    const pending = await requests.find({ employee: me._id, kind: "advance", status: "pending" }, { projection: { amount: 1 } }).toArray();
    if (pending.length >= 3) return fail("มีคำขอเบิกรออนุมัติอยู่แล้ว");
    if (pending.reduce((s, r) => s + (r.amount ?? 0), 0) + amount > me.salary) return fail("ยอดรออนุมัติรวมเกินเงินเดือน");
    await requests.insertOne({ ...base, kind: "advance", amount, note });
    await appAudit(me, "app.advance");
  } else if (b.kind === "certificate") {
    if (b.certKind !== "work" && b.certKind !== "salary") return fail("ประเภทหนังสือไม่ถูกต้อง");
    const purpose = String(b.purpose ?? "").trim().slice(0, 200);
    if (purpose.length < 2) return fail("กรุณาระบุวัตถุประสงค์");
    if (await requests.countDocuments({ employee: me._id, kind: "certificate", certKind: b.certKind, status: "pending" })) return fail("มีคำขอหนังสือประเภทนี้รออนุมัติอยู่แล้ว");
    await requests.insertOne({ ...base, kind: "certificate", certKind: b.certKind, purpose, docBranchId: me.branchId });
    await appAudit(me, "app.certificate");
  } else if (b.kind === "slip") {
    const month = String(b.month ?? "");
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month) || month >= todayBangkok().slice(0, 7)) return fail("เดือนไม่ถูกต้อง");
    if (await requests.countDocuments({ employee: me._id, kind: "slip", month, status: { $in: ["pending", "approved"] } })) return fail("เคยขอสลิปเดือนนี้แล้ว");
    await requests.insertOne({ ...base, kind: "slip", month });
    await appAudit(me, "app.slip");
  } else if (b.kind === "punch") {
    const date = String(b.date ?? ""), checkIn = String(b.checkIn ?? ""), checkOut = String(b.checkOut ?? "");
    const note = String(b.reason ?? "").trim().slice(0, 300);
    const today = todayBangkok();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || addDays(date, 0) !== date || date > today || date < addDays(today, -30)) return fail("แก้ไขเวลาย้อนหลังได้ไม่เกิน 30 วัน");
    if (!HHMM.test(checkIn) || (checkOut && (!HHMM.test(checkOut) || checkOut <= checkIn))) return fail("เวลาไม่ถูกต้อง");
    if (note.length < 2) return fail("กรุณาระบุเหตุผล");
    if (await requests.countDocuments({ employee: me._id, kind: "punch", fixDate: date, status: "pending" })) return fail("มีคำขอแก้ไขเวลาของวันนี้รออนุมัติอยู่แล้ว");
    await requests.insertOne({ ...base, kind: "punch", fixDate: date, fixIn: checkIn, ...(checkOut ? { fixOut: checkOut } : {}), note });
    await appAudit(me, "app.punchfix");
  } else return fail("ประเภทคำขอไม่ถูกต้อง");
  return ok({ ok: true });
}
