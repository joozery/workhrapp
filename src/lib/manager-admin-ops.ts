import "server-only";
import { managerAudit } from "./audit";
import { collections } from "./mongodb";
import { hashPassword } from "./password";
import { deleteFile, uploadFile } from "./storage";

type Me = { id: string; name: string; role: "hr" | "executive" };
const text = (f: FormData, k: string) => String(f.get(k) ?? "").trim();

// Shared by the /m Server Actions and the mobile API. Each returns an error message, or "" on success.
export async function saveBranchAs(me: Me, f: FormData, via = "แอปมือถือ"): Promise<string> {
  const id = text(f, "id"), name = text(f, "name"), pct = Number(text(f, "commissionPercent"));
  if (!name || name.length > 60) return "กรุณาระบุชื่อสาขา (ไม่เกิน 60 ตัวอักษร)";
  if (!Number.isFinite(pct) || pct < 0 || pct > 20) return "อัตราค่าคอมมิชชันต้องอยู่ระหว่าง 0-20%";
  const commissionRate = Math.round(pct * 100) / 10000;
  const { branches } = await collections();
  if (id) { if (!(await branches.updateOne({ _id: id }, { $set: { name, commissionRate } })).matchedCount) return "ไม่พบสาขา"; }
  else {
    const all = await branches.find({}, { projection: { _id: 1 } }).toArray();
    const next = Math.max(0, ...all.map((b) => Number(b._id.replace(/^b/, "")) || 0)) + 1;
    await branches.insertOne({ _id: `b${next}`, name, commissionRate });
  }
  await managerAudit(me, "branch.save", id || name, `${name} · ${via}`);
  return "";
}

export async function saveUserAs(me: Me, f: FormData, via = "แอปมือถือ"): Promise<string> {
  if (me.role !== "executive") return "เฉพาะผู้บริหารเท่านั้น";
  const id = text(f, "id"), name = text(f, "name"), role = text(f, "role"), password = String(f.get("password") ?? "");
  if (!name || name.length > 60) return "กรุณาระบุชื่อที่แสดง";
  if (role !== "hr" && role !== "executive") return "บทบาทไม่ถูกต้อง";
  if (password && password.length < 8) return "รหัสผ่านต้องยาวอย่างน้อย 8 ตัวอักษร";
  const { users } = await collections();
  if (id) {
    if (id === me.id && role !== me.role) return "เปลี่ยนบทบาทของตัวเองไม่ได้";
    await users.updateOne({ _id: id }, { $set: { name, role: role as "hr", ...(password ? { passwordHash: hashPassword(password) } : {}) } });
    await managerAudit(me, "user.update", id, `${password ? "ตั้งรหัสผ่านใหม่ · " : ""}${via}`);
  } else {
    const username = text(f, "username").toLowerCase();
    if (!/^[a-z0-9._-]{3,30}$/.test(username)) return "ชื่อผู้ใช้ใช้ a-z, 0-9, . _ - ความยาว 3-30";
    if (!password) return "กรุณาตั้งรหัสผ่าน";
    if (await users.findOne({ _id: username })) return `ชื่อผู้ใช้ ${username} ถูกใช้แล้ว`;
    await users.insertOne({ _id: username, name, role: role as "hr", passwordHash: hashPassword(password) });
    await managerAudit(me, "user.create", username, via);
  }
  return "";
}

export async function deleteUserAs(me: Me, id: string, via = "แอปมือถือ"): Promise<string> {
  if (me.role !== "executive") return "เฉพาะผู้บริหารเท่านั้น";
  if (id === me.id) return "ลบบัญชีของตัวเองไม่ได้";
  const { users } = await collections();
  if (!(await users.deleteOne({ _id: id })).deletedCount) return "ไม่พบผู้ใช้";
  await managerAudit(me, "user.delete", id, via);
  return "";
}

export async function attachProofAs(me: Me, f: FormData, via = "แอปมือถือ"): Promise<string> {
  const id = text(f, "id"), file = f.get("file");
  if (!(file instanceof File) || file.size === 0) return "กรุณาเลือกไฟล์สลิป";
  const { requests } = await collections();
  const req = await requests.findOne({ _id: id, kind: "advance", status: "approved" });
  if (!req) return "แนบได้เฉพาะคำขอเบิกเงินที่อนุมัติแล้ว";
  let proof;
  try { proof = await uploadFile(`proof/${req.employee}`, file); } catch (e) { return e instanceof Error ? e.message : "อัปโหลดไม่สำเร็จ"; }
  await requests.updateOne({ _id: id }, { $set: { proof } });
  if (req.proof) await deleteFile(req.proof.key).catch(() => undefined);
  await managerAudit(me, "request.proof", id, `${proof.name} · ${via}`);
  return "";
}

