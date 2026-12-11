import "server-only";
import { randomBytes } from "node:crypto";
import { managerAudit } from "./audit";
import { collections, EMPLOYEE_DOC_KINDS, RECORD_KINDS, type RecordKind } from "./mongodb";
import { hashPassword, verifyPassword } from "./password";
import { deleteFile, uploadFile } from "./storage";

type Me = { id: string; name: string; role: "hr" | "executive" };
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const rid = (p: string) => `${p}${Date.now().toString(36)}${randomBytes(3).toString("hex")}`;

/** A manager changes their own sign-in password (the session token is tied to the password, so the app must sign in again). "" = success. */
export async function changeOwnPasswordAs(me: Me, current: string, next: string): Promise<string> {
  if (next.length < 8 || next.length > 100) return "รหัสผ่านใหม่ต้องยาว 8-100 ตัวอักษร";
  const { users } = await collections();
  const user = await users.findOne({ _id: me.id });
  if (!user || !verifyPassword(current, user.passwordHash)) return "รหัสผ่านปัจจุบันไม่ถูกต้อง";
  if (current === next) return "รหัสผ่านใหม่ต้องไม่ซ้ำกับรหัสเดิม";
  await users.updateOne({ _id: me.id }, { $set: { passwordHash: hashPassword(next) } });
  await managerAudit(me, "password.change", me.id, "แอปมือถือ");
  return "";
}

/** Profile photo (image files only). "" = success. */
export async function setEmployeePhotoAs(me: Me, id: string, file: File | undefined): Promise<string> {
  if (!file) return "กรุณาเลือกรูป";
  if (!file.type.startsWith("image/")) return "รูปพนักงานต้องเป็นไฟล์ภาพ (JPG, PNG, WebP)";
  const { employees } = await collections();
  const e = await employees.findOne({ _id: id }, { projection: { photo: 1 } });
  if (!e) return "ไม่พบพนักงาน";
  let stored;
  try { stored = await uploadFile(`employees/${id}/photo`, file); } catch (error) { return error instanceof Error ? error.message : "อัปโหลดไม่สำเร็จ"; }
  await employees.updateOne({ _id: id }, { $set: { photo: stored } });
  if (e.photo) await deleteFile(e.photo.key).catch(() => undefined);
  await managerAudit(me, "employee.photo", id, "แอปมือถือ");
  return "";
}

export async function listRecords(id: string) {
  const { employeeRecords } = await collections();
  const rows = await employeeRecords.find({ employee: id }).sort({ date: -1, createdAt: -1 }).limit(100).toArray();
  return rows.map((r) => ({ id: r._id, kind: r.kind, label: RECORD_KINDS[r.kind] ?? r.kind, date: r.date, text: r.text, score: r.score ?? null }));
}

/** HR history entry: appraisal (score 1-5), warning or note. "" = success. */
export async function addRecordAs(me: Me, id: string, kind: string, date: string, body: string, scoreRaw: unknown): Promise<string> {
  if (!(kind === "appraisal" || kind === "warning" || kind === "note")) return "ประเภทไม่ถูกต้อง";
  if (!DATE.test(date)) return "กรุณาเลือกวันที่";
  const text = body.trim().slice(0, 1000);
  if (text.length < 2) return "กรุณาระบุรายละเอียด";
  const score = Number(scoreRaw || 0);
  if (kind === "appraisal" && !(Number.isInteger(score) && score >= 1 && score <= 5)) return "คะแนนประเมินต้องเป็น 1-5";
  const { employees, employeeRecords } = await collections();
  if (!(await employees.findOne({ _id: id }, { projection: { _id: 1 } }))) return "ไม่พบพนักงาน";
  await employeeRecords.insertOne({ _id: rid("r"), employee: id, kind: kind as RecordKind, date, text, ...(kind === "appraisal" ? { score } : {}), by: me.id, createdAt: new Date().toISOString() });
  await managerAudit(me, "employee.record", id, `${kind} · แอปมือถือ`);
  return "";
}

export async function listDocuments(id: string) {
  const { employees } = await collections();
  const e = await employees.findOne({ _id: id }, { projection: { documents: 1 } });
  return (e?.documents ?? []).map((d) => ({ id: d.id, kind: d.kind, kindLabel: EMPLOYEE_DOC_KINDS[d.kind] ?? d.kind, title: d.title, name: d.file.name, type: d.file.type, uploadedAt: d.uploadedAt }));
}

export async function addDocumentAs(me: Me, id: string, kind: string, title: string, file: File | undefined): Promise<string> {
  if (!(kind in EMPLOYEE_DOC_KINDS)) return "ประเภทเอกสารไม่ถูกต้อง";
  if (!file) return "กรุณาเลือกไฟล์";
  const { employees } = await collections();
  if (!(await employees.findOne({ _id: id }, { projection: { _id: 1 } }))) return "ไม่พบพนักงาน";
  let stored;
  try { stored = await uploadFile(`employees/${id}/docs`, file); } catch (error) { return error instanceof Error ? error.message : "อัปโหลดไม่สำเร็จ"; }
  const k = kind as keyof typeof EMPLOYEE_DOC_KINDS;
  const doc = { id: randomBytes(6).toString("hex"), kind: k, title: title.trim().slice(0, 80) || EMPLOYEE_DOC_KINDS[k], file: stored, uploadedAt: new Date().toISOString(), uploadedBy: me.id };
  await employees.updateOne({ _id: id }, { $push: { documents: doc } });
  await managerAudit(me, "employee.document", id, `เพิ่ม ${doc.title} (${stored.name}) · แอปมือถือ`);
  return "";
}

export async function deleteDocumentAs(me: Me, id: string, docId: string): Promise<string> {
  const { employees } = await collections();
  const e = await employees.findOne({ _id: id }, { projection: { documents: 1 } });
  const doc = e?.documents?.find((d) => d.id === docId);
  if (!doc) return "ไม่พบเอกสาร";
  await employees.updateOne({ _id: id }, { $pull: { documents: { id: docId } } });
  await deleteFile(doc.file.key).catch(() => undefined);
  await managerAudit(me, "employee.document", id, `ลบ ${doc.title} (${doc.file.name}) · แอปมือถือ`);
  return "";
}

/** PDPA erasure of a former employee (executives only): personal data and files go, id/code/payroll history stay. "" = success. */
export async function anonymizeEmployeeAs(me: Me, id: string, confirmCode: string): Promise<string> {
  if (me.role !== "executive") return "เฉพาะผู้บริหารเท่านั้น";
  const { employees, employeeRecords } = await collections();
  const e = await employees.findOne({ _id: id });
  if (!e) return "ไม่พบพนักงาน";
  if (e.active) return "ต้องตั้งพนักงานเป็นลาออกก่อน";
  if (confirmCode.trim().toUpperCase() !== e.code) return "รหัสพนักงานที่พิมพ์ยืนยันไม่ตรง";
  for (const f of [e.photo, ...(e.documents ?? []).map((d) => d.file)]) if (f) await deleteFile(f.key).catch(() => undefined);
  await employees.updateOne({ _id: id }, {
    $set: { prefix: "", firstName: "ผู้ใช้ที่ถูกลบ", lastName: e.code, nickname: "", phone: "" },
    $unset: { idCard: "", bankName: "", bankAccount: "", passwordHash: "", photo: "", documents: "", emergencyName: "", emergencyPhone: "", emergencyRelation: "", pdpaConsent: "" },
  });
  await employeeRecords.deleteMany({ employee: id, kind: { $in: ["warning", "appraisal", "note"] } });
  await managerAudit(me, "pdpa.anonymize", e.code, `โดย ${me.id} · แอปมือถือ`);
  return "";
}
