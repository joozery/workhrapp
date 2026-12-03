"use client";

import { useActionState } from "react";
import { loginDemoEmployee } from "@/app/demo-login-action";

type EmployeeLoginFormProps = {
  demoCode: string;
  demoPassword: string;
};

export function EmployeeLoginForm({ demoCode, demoPassword }: EmployeeLoginFormProps) {
  const [error, action, pending] = useActionState(loginDemoEmployee, "");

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

      <details className="login-demo">
        <summary>ดูบัญชีทดลอง</summary>
        <p>รหัสพนักงาน <strong>{demoCode}</strong><br />รหัสผ่าน <strong>{demoPassword}</strong></p>
      </details>
    </section>
  );
}
