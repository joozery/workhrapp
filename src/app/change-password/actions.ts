"use server";

import { redirect } from "next/navigation";
import { requireEmployee, setEmployeeCookie } from "@/lib/current-employee";
import { collections } from "@/lib/mongodb";
import { hashPassword, verifyPassword } from "@/lib/password";

export async function changePassword(_previous: string, formData: FormData): Promise<string> {
  const me = await requireEmployee({ allowPasswordChange: true });
  const current = String(formData.get("current") ?? "");
  const next = String(formData.get("next") ?? "");
  const confirm = String(formData.get("confirm") ?? "");

  if (next.length < 8) return "รหัสผ่านใหม่ต้องยาวอย่างน้อย 8 ตัวอักษร";
  if (next.length > 100) return "รหัสผ่านยาวเกินไป";
  if (next !== confirm) return "ยืนยันรหัสผ่านไม่ตรงกัน";
  if (next === me.code || next === current) return "รหัสผ่านใหม่ต้องไม่ซ้ำกับรหัสพนักงานหรือรหัสผ่านเดิม";

  const { employees } = await collections();
  const doc = await employees.findOne({ _id: me._id }, { projection: { passwordHash: 1 } });
  if (!verifyPassword(current, doc?.passwordHash)) return "รหัสผ่านปัจจุบันไม่ถูกต้อง";

  const passwordHash = hashPassword(next);
  await employees.updateOne({ _id: me._id }, { $set: { passwordHash, mustChangePassword: false } });
  await setEmployeeCookie(me._id, passwordHash); // the old session dies with the old hash; keep this device signed in
  redirect("/home");
}
