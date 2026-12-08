"use client";

import { useActionState } from "react";
import { changePassword } from "./actions";

export function ChangePasswordForm({ forced }: { forced: boolean }) {
  const [error, action, pending] = useActionState(changePassword, "");
  return (
    <form className="login-form" action={action} aria-busy={pending}>
      <label>
        รหัสผ่านปัจจุบัน
        <input name="current" type="password" autoComplete="current-password" required />
      </label>
      <label>
        รหัสผ่านใหม่ (อย่างน้อย 8 ตัวอักษร)
        <input name="next" type="password" autoComplete="new-password" minLength={8} required />
      </label>
      <label>
        ยืนยันรหัสผ่านใหม่
        <input name="confirm" type="password" autoComplete="new-password" minLength={8} required />
      </label>
      {error && <p className="login-error" role="alert">{error}</p>}
      <button type="submit" disabled={pending}>{pending ? "กำลังบันทึก…" : forced ? "ตั้งรหัสผ่านและเข้าใช้งาน" : "เปลี่ยนรหัสผ่าน"}</button>
    </form>
  );
}
