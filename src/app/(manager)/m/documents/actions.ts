"use server";

import { revalidatePath } from "next/cache";
import { managerAudit } from "@/lib/audit";
import { requireManager } from "@/lib/current-manager";
import { getDocSettings } from "@/lib/doc-settings-db";
import { collections } from "@/lib/mongodb";
import { deleteFile, uploadFile, type StoredFile } from "@/lib/storage";

const text = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const raw = (f: FormData, k: string) => String(f.get(k) ?? "").replace(/\r\n/g, "\n").trim();

async function deleteUnreferenced(files: (StoredFile | undefined)[]) {
  const { settings } = await collections();
  for (const file of files) {
    if (!file) continue;
    const used = await settings.countDocuments({ $or: [{ "logo.key": file.key }, { "signer.image.key": file.key }] });
    if (!used) await deleteFile(file.key).catch(() => undefined);
  }
}

export async function saveDocuments(f: FormData): Promise<string> {
  const me = await requireManager();
  const companyName = text(f, "companyName"), signerName = text(f, "signerName");
  if (!companyName) return "กรุณาระบุชื่อบริษัท";
  if (!signerName) return "กรุณาระบุชื่อผู้ลงนาม";
  const limits: [string, number][] = [["companyName", 160], ["companyAddress", 400], ["taxId", 40], ["phone", 40], ["signerName", 120], ["signerTitle", 120], ["certWorkTitle", 120], ["certSalaryTitle", 120], ["certWorkBody", 4000], ["certSalaryBody", 4000], ["slipTitle", 120], ["slipFooter", 300], ["receiverLabel", 60], ["payerLabel", 60]];
  for (const [k, max] of limits) if (raw(f, k).length > max) return `ข้อความยาวเกินกำหนด (${max} ตัวอักษร)`;
  for (const k of ["certWorkTitle", "certSalaryTitle", "certWorkBody", "certSalaryBody", "slipTitle", "receiverLabel", "payerLabel"]) if (!raw(f, k)) return "กรุณากรอกหัวข้อและเนื้อหาให้ครบ";

  const current = await getDocSettings();
  const pick = async (field: string, removeField: string, old: StoredFile | undefined) => {
    const file = f.get(field);
    if (file instanceof File && file.size > 0) {
      if (!file.type.startsWith("image/")) throw new Error("โลโก้และลายเซ็นต้องเป็นไฟล์รูป JPG, PNG หรือ WebP");
      return { file: await uploadFile("documents", file), trash: old };
    }
    if (f.get(removeField) === "on") return { file: undefined, trash: old };
    return { file: old, trash: undefined };
  };
  let logo, sig;
  try { logo = await pick("logoFile", "removeLogo", current.logo); sig = await pick("signatureFile", "removeSignature", current.signer.image); }
  catch (e) { return e instanceof Error ? e.message : "อัปโหลดไฟล์ไม่สำเร็จ"; }

  const doc = {
    company: { name: companyName, address: text(f, "companyAddress"), taxId: text(f, "taxId"), phone: text(f, "phone") },
    logo: logo.file ?? null,
    signer: { name: signerName, title: text(f, "signerTitle"), image: sig.file ?? null },
    certificate: { work: { title: raw(f, "certWorkTitle"), body: raw(f, "certWorkBody") }, salary: { title: raw(f, "certSalaryTitle"), body: raw(f, "certSalaryBody") } },
    slip: { title: raw(f, "slipTitle"), footer: raw(f, "slipFooter"), receiverLabel: raw(f, "receiverLabel"), payerLabel: raw(f, "payerLabel") },
    updatedAt: new Date().toISOString(), updatedBy: me.id,
  };
  await (await collections()).settings.updateOne({ _id: "documents" }, { $set: doc }, { upsert: true });
  await deleteUnreferenced([logo.trash, sig.trash]);
  await managerAudit(me, "settings.documents", undefined, "แอปมือถือ");
  revalidatePath("/m/documents");
  return "";
}

/** Back to the built-in wording and letterhead (uploaded images are removed). */
export async function resetDocuments(): Promise<string> {
  const me = await requireManager();
  const current = await getDocSettings();
  await (await collections()).settings.deleteOne({ _id: "documents" });
  await deleteUnreferenced([current.logo, current.signer.image]);
  await managerAudit(me, "settings.documents", undefined, "คืนค่าเริ่มต้น · แอปมือถือ");
  revalidatePath("/m/documents");
  return "";
}
