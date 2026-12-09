import "server-only";
import { randomBytes } from "node:crypto";
import { addDays, weekday } from "./attendance";
import { managerAudit } from "./audit";
import { collections, type LeaveDoc, type LeaveType, type RequestDoc } from "./mongodb";

type Me = { id: string; name: string };
const text = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const isDate = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v));
const rid = (p: string) => `${p}${Date.now().toString(36)}${randomBytes(3).toString("hex")}`;
const LEAVE: Record<LeaveType, string> = { annual: "ลาพักร้อน", sick: "ลาป่วย", personal: "ลากิจ", other: "ลาอื่นๆ" };
const QUOTA: Record<LeaveType, number> = { annual: 6, sick: 30, personal: 3, other: 0 };

// Shared by the /m Server Actions and the mobile API. Each returns an error message, or "" on success.
export async function createTaskAs(me: Me, f: FormData, via = "แอปมือถือ"): Promise<string> {
  const employee = text(f, "employee"), title = text(f, "title"), due = text(f, "dueDate"), priority = text(f, "priority");
  if (!title || title.length > 120) return "กรุณาระบุชื่องาน (ไม่เกิน 120 ตัวอักษร)";
  if (!isDate(due)) return "กรุณาเลือกวันที่กำหนดส่ง";
  if (!["low", "normal", "high", "urgent"].includes(priority)) return "ระดับความสำคัญไม่ถูกต้อง";
  const { employees, tasks } = await collections();
  if (!(await employees.findOne({ _id: employee, active: true }, { projection: { _id: 1 } }))) return "ไม่พบพนักงานคนนี้";
  const now = new Date().toISOString();
  await tasks.insertOne({ _id: rid("t"), title, description: text(f, "description").slice(0, 1000), employee, assignedBy: me.id, priority: priority as "low", dueDate: due, status: "todo", createdAt: now, updatedAt: now });
  await managerAudit(me, "task.create", title, via);
  return "";
}

export async function createLeaveForAs(me: Me, f: FormData, via = "แอปมือถือ"): Promise<string> {
  const employeeId = text(f, "employee"), type = text(f, "type") as LeaveType, start = text(f, "startDate"), end = text(f, "endDate");
  if (!(type in LEAVE)) return "ประเภทการลาไม่ถูกต้อง";
  if (!isDate(start) || !isDate(end)) return "กรุณาเลือกวันที่ให้ครบ";
  if (end < start) return "วันสิ้นสุดต้องไม่ก่อนวันเริ่ม";
  const { employees, leaves, holidays, settings } = await collections();
  const emp = await employees.findOne({ _id: employeeId, active: true });
  if (!emp) return "ไม่พบพนักงานคนนี้";
  const hol = new Set((await holidays.find({ _id: { $gte: start, $lte: end } }).toArray()).map((h) => h._id));
  let days = 0;
  for (let d = start; d <= end; d = addDays(d, 1)) if (weekday(d) !== emp.dayOff && !hol.has(d)) days++;
  if (days === 0) return "ช่วงวันที่เลือกเป็นวันหยุดทั้งหมด";
  const q = (await settings.findOne({ _id: "leaveQuota" }))?.[type];
  const quota = typeof q === "number" && q >= 0 ? q : QUOTA[type];
  if (quota > 0) {
    const y = start.slice(0, 4);
    const used = (await leaves.find({ employee: employeeId, type, status: { $in: ["approved", "pending"] }, startDate: { $gte: `${y}-01-01`, $lte: `${y}-12-31` } }).toArray()).reduce((s, l) => s + l.days, 0);
    if (used + days > quota) return `สิทธิ์${LEAVE[type]}ปีนี้เหลือ ${Math.max(0, quota - used)} วัน แต่ขอลา ${days} วัน`;
  }
  const overlap = await leaves.findOne({ employee: employeeId, status: { $in: ["pending", "approved"] }, startDate: { $lte: end }, endDate: { $gte: start } });
  if (overlap) return `ซ้อนกับใบลาที่มีอยู่แล้ว (${overlap.startDate} ถึง ${overlap.endDate})`;
  const now = new Date().toISOString();
  const approveNow = f.get("approveNow") === "on";
  const doc: LeaveDoc = { _id: rid("l"), employee: employeeId, type, startDate: start, endDate: end, days, reason: text(f, "reason").slice(0, 300), status: approveNow ? "approved" : "pending", createdAt: now, ...(approveNow ? { decidedBy: me.id, decidedAt: now } : {}) };
  await leaves.insertOne(doc);
  await managerAudit(me, "leave.create", employeeId, `${type} ${start} ถึง ${end} (${days} วัน)${approveNow ? " อนุมัติทันที" : ""} · ${via}`);
  return "";
}

export async function createAdvanceForAs(me: Me, f: FormData, via = "แอปมือถือ"): Promise<string> {
  const amount = Number(text(f, "amount"));
  const { employees, requests } = await collections();
  const emp = await employees.findOne({ _id: text(f, "employee"), active: true });
  if (!emp) return "ไม่พบพนักงานคนนี้";
  if (!Number.isFinite(amount) || amount <= 0) return "กรุณาระบุจำนวนเงินให้ถูกต้อง";
  if (amount > emp.salary + emp.positionAllowance) return "จำนวนเงินเกินรายได้ต่อเดือนของพนักงาน";
  const now = new Date().toISOString();
  const approveNow = f.get("approveNow") === "on";
  const doc: RequestDoc = { _id: rid("r"), employee: emp._id, kind: "advance", status: approveNow ? "approved" : "pending", createdAt: now, amount: Math.round(amount), note: text(f, "note").slice(0, 300), ...(approveNow ? { decidedBy: me.id, decidedAt: now } : {}) };
  await requests.insertOne(doc);
  await managerAudit(me, "request.create", emp._id, `advance${approveNow ? " (อนุมัติทันที)" : ""} · ${via}`);
  return "";
}

