"use client";

import { useActionState } from "react";
import { loginEmployee } from "@/app/login-actions";

export function EmployeeLoginForm() {
  const [error, action, pending] = useActionState(loginEmployee, "");

  return (
    <section className="login-content" aria-labelledby="login-heading">
      <h1 id="login-heading">เข้าสู่ระบบ</h1>
      <p>เข้าสู่บัญชีพนักงาน Work HR</p>

      <form className="login-form" action={action} aria-busy={pending}>
        <label>
          รหัสพนักงาน
          <input name="employeeCode" autoComplete="username" autoCapitalize="characters" spellCheck={false} required />
        </label>
        <label>
          รหัสผ่าน
          <input name="password" type="password" autoComplete="current-password" required />
        </label>
        {error && <p className="login-error" role="alert">{error}</p>}
        <button type="submit" disabled={pending}>{pending ? "กำลังเข้าสู่ระบบ…" : "เข้าสู่ระบบ"}</button>
      </form>
      <p className="login-help">ลืมรหัสผ่าน? ติดต่อฝ่ายบุคคลเพื่อรีเซ็ต</p>
    </section>
  );
}
