import "server-only";
import { isValidThaiId } from "./thai-id";
import { randomBytes } from "node:crypto";
import { addDays, todayBangkok, weekday } from "./attendance";
import { managerAudit } from "./audit";
import { hashPassword } from "./password";
import { collections, isDuplicateKey, type EmployeeDoc, type LeaveDoc, type LeaveType, type RequestDoc } from "./mongodb";

type Me = { id: string; name: string };
const text = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const isDate = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v));
const isTime = (v: string) => /^([01]\d|2[0-3]):[0-5]\d$/.test(v);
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

/** Slip, certificate and punch-correction requests recorded on an employee's behalf (same rules as the dashboard). */
export async function createOtherRequestForAs(me: Me, kind: "punch" | "slip" | "certificate", f: FormData, via = "แอปมือถือ"): Promise<string> {
  const { employees, requests } = await collections();
  const emp = await employees.findOne({ _id: text(f, "employee"), active: true });
  if (!emp) return "ไม่พบพนักงานคนนี้";
  const now = new Date().toISOString();
  const approveNow = f.get("approveNow") === "on";
  const doc: RequestDoc = { _id: rid("r"), employee: emp._id, kind, status: approveNow ? "approved" : "pending", createdAt: now, ...(approveNow ? { decidedBy: me.id, decidedAt: now } : {}) } as RequestDoc;
  if (kind === "punch") {
    const fixDate = text(f, "fixDate"), fixIn = text(f, "fixIn"), fixOut = text(f, "fixOut");
    if (!isDate(fixDate) || fixDate > todayBangkok()) return "กรุณาเลือกวันที่ที่ต้องการแก้ไข (ไม่เกินวันนี้)";
    if (!isTime(fixIn) || (fixOut && (!isTime(fixOut) || fixOut <= fixIn))) return "เวลาเข้า/ออกไม่ถูกต้อง (เวลาออกต้องหลังเวลาเข้า)";
    doc.fixDate = fixDate; doc.fixIn = fixIn; if (fixOut) doc.fixOut = fixOut;
    doc.note = text(f, "note").slice(0, 300);
  } else if (kind === "slip") {
    const month = text(f, "month");
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) return "กรุณาเลือกเดือนของสลิป";
    doc.month = month;
  } else {
    const certKind = text(f, "certKind");
    if (certKind !== "work" && certKind !== "salary") return "ประเภทหนังสือรับรองไม่ถูกต้อง";
    doc.certKind = certKind;
    doc.purpose = text(f, "purpose").slice(0, 300);
    doc.docBranchId = emp.branchId;
  }
  await requests.insertOne(doc);
  await managerAudit(me, "request.create", emp._id, `${kind}${approveNow ? " (อนุมัติทันที)" : ""} · ${via}`);
  return "";
}

type Fields = Omit<EmployeeDoc, "_id" | "code" | "active" | "passwordHash">;
function parseEmployee(f: FormData): { error: string; fields?: undefined } | { error?: undefined; fields: Fields } {
  const prefix = text(f, "prefix"), firstName = text(f, "firstName"), lastName = text(f, "lastName"), position = text(f, "position");
  const salary = Number(text(f, "salary")), allowance = Number(text(f, "positionAllowance") || 0), diligence = Number(text(f, "diligenceAllowance") || 0), dayOff = Number(text(f, "dayOff"));
  const startDate = text(f, "startDate"), shiftStart = text(f, "shiftStart"), shiftEnd = text(f, "shiftEnd");
  if (!prefix || !firstName || !lastName) return { error: "กรุณาระบุคำนำหน้า ชื่อ และนามสกุล" };
  if (!position) return { error: "กรุณาระบุตำแหน่ง" };
  if (!isDate(startDate)) return { error: "กรุณาเลือกวันเริ่มงาน" };
  if (!Number.isFinite(salary) || salary < 0 || !Number.isFinite(allowance) || allowance < 0 || !Number.isFinite(diligence) || diligence < 0) return { error: "เงินเดือน ค่าตำแหน่ง หรือเบี้ยขยันไม่ถูกต้อง" };
  if (!Number.isInteger(dayOff) || dayOff < 0 || dayOff > 6) return { error: "วันหยุดประจำสัปดาห์ไม่ถูกต้อง" };
  if ((shiftStart && !isTime(shiftStart)) || (shiftEnd && !isTime(shiftEnd))) return { error: "เวลาทำงานไม่ถูกต้อง" };
  const fields = { prefix, firstName, lastName, nickname: text(f, "nickname"), position, branchId: text(f, "branchId"), startDate, salary, positionAllowance: allowance, diligenceAllowance: diligence, phone: text(f, "phone").slice(0, 30), dayOff, ...(shiftStart && shiftEnd ? { shiftStart, shiftEnd } : {}) };
  return { fields };
}

export async function saveEmployeeAs(me: Me, f: FormData, via = "แอปมือถือ"): Promise<string> {
  const id = text(f, "id");
  const parsed = parseEmployee(f);
  if (parsed.error !== undefined) return parsed.error;
  const { employees, branches } = await collections();
  if (!(await branches.findOne({ _id: parsed.fields.branchId }))) return "กรุณาเลือกสาขา";
  // Optional HR-only details: a client that omits a key leaves the stored value alone; an empty value clears it.
  const extra: Record<string, string> = {}, extraUnset: Record<string, ""> = {};
  for (const k of ["department", "idCard", "bankName", "bankAccount", "emergencyName", "emergencyPhone", "emergencyRelation"] as const) {
    if (!f.has(k)) continue;
    let v = text(f, k).slice(0, 80);
    if (k === "idCard" || k === "bankAccount") v = v.replace(/[\s-]/g, "");
    if (k === "idCard" && v && !isValidThaiId(v)) return "เลขบัตรประชาชนไม่ถูกต้อง (13 หลัก ตรวจเลขท้ายไม่ผ่าน)";
    if (k === "bankAccount" && v && !/^\d{6,20}$/.test(v)) return "เลขบัญชีธนาคารต้องเป็นตัวเลข 6-20 หลัก";
    if (v) extra[k] = v; else extraUnset[k] = "";
  }
  if (id) {
    const unset = { ...(parsed.fields.shiftStart ? {} : { shiftStart: "", shiftEnd: "" }), ...extraUnset };
    const r = await employees.updateOne({ _id: id }, { $set: { ...parsed.fields, ...extra, active: f.get("active") === "on" }, ...(Object.keys(unset).length ? { $unset: unset } : {}) } as never);
    if (!r.matchedCount) return "ไม่พบพนักงาน";
    await managerAudit(me, "employee.update", id, via);
  } else {
    const code = text(f, "code").toUpperCase(), password = String(f.get("password") ?? "");
    if (!/^[A-Z0-9-]{3,20}$/.test(code)) return "รหัสพนักงานไม่ถูกต้อง (ใช้ A-Z, 0-9 และ - เท่านั้น)";
    if (password.length < 8) return "รหัสผ่านต้องยาวอย่างน้อย 8 ตัวอักษร";
    try {
      await employees.insertOne({ _id: `e${Date.now().toString(36)}`, code, active: true, ...parsed.fields, ...extra, passwordHash: hashPassword(password), mustChangePassword: true } as EmployeeDoc);
    } catch (e) {
      if (isDuplicateKey(e)) return `รหัส ${code} ถูกใช้แล้ว`;
      throw e;
    }
    await managerAudit(me, "employee.create", code, via);
  }
  return "";
}

export async function resetEmployeePasswordAs(me: Me, id: string, password: string, via = "แอปมือถือ"): Promise<string> {
  if (password.length < 8) return "รหัสผ่านต้องยาวอย่างน้อย 8 ตัวอักษร";
  const { employees } = await collections();
  const r = await employees.updateOne({ _id: id }, { $set: { passwordHash: hashPassword(password), mustChangePassword: true } });
  if (!r.matchedCount) return "ไม่พบพนักงาน";
  await managerAudit(me, "employee.resetPassword", id, via);
  return "";
}
