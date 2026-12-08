"use server";

import { revalidatePath } from "next/cache";
import { appAudit } from "@/lib/audit";
import { requireEmployee } from "@/lib/current-employee";
import { collections } from "@/lib/mongodb";
import { deleteFile, uploadFile } from "@/lib/storage";

type R = { error: string };

/** Employees may change only their own photo. Images only (checked again by magic bytes in uploadFile). */
export async function setAvatar(formData: FormData): Promise<R> {
  const me = await requireEmployee();
  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) return { error: "กรุณาเลือกรูป" };
  if (!file.type.startsWith("image/")) return { error: "ต้องเป็นไฟล์ภาพ (JPG, PNG, WebP)" };
  let stored;
  try { stored = await uploadFile(`employees/${me._id}/photo`, file); } catch (e) { return { error: e instanceof Error ? e.message : "อัปโหลดไม่สำเร็จ" }; }
  const { employees } = await collections();
  const old = await employees.findOne({ _id: me._id }, { projection: { photo: 1 } });
  await employees.updateOne({ _id: me._id }, { $set: { photo: stored } });
  if (old?.photo) await deleteFile(old.photo.key).catch((e) => console.error("delete old photo failed", e));
  await appAudit(me, "app.photo", me.code, "เปลี่ยนรูปโปรไฟล์");
  revalidatePath("/profile");
  return { error: "" };
}

export async function removeAvatar(): Promise<R> {
  const me = await requireEmployee();
  const { employees } = await collections();
  const old = await employees.findOne({ _id: me._id }, { projection: { photo: 1 } });
  if (!old?.photo) return { error: "" };
  await employees.updateOne({ _id: me._id }, { $unset: { photo: "" } });
  await deleteFile(old.photo.key).catch((e) => console.error("delete photo failed", e));
  await appAudit(me, "app.photo", me.code, "ลบรูปโปรไฟล์");
  revalidatePath("/profile");
  return { error: "" };
}
