"use client";

import { useActionState, useState } from "react";
import { loginEmployee, loginManager } from "@/app/login-actions";

type Mode = "employee" | "manager";

/** One sign-in screen for everyone: employees use their code, HR and executives use their dashboard account. */
export function LoginForm() {
  const [mode, setMode] = useState<Mode>("employee");
  const [empError, empAction, empPending] = useActionState(loginEmployee, "");
  const [mgrError, mgrAction, mgrPending] = useActionState(loginManager, "");
  const manager = mode === "manager";
  const error = manager ? mgrError : empError;
  const pending = manager ? mgrPending : empPending;

  return (
    <section className="login-content" aria-labelledby="login-heading">
      <h1 id="login-heading">เข้าสู่ระบบ</h1>
      <div className="login-tabs" role="tablist" aria-label="ประเภทผู้ใช้">
        <button type="button" role="tab" aria-selected={!manager} onClick={() => setMode("employee")}>พนักงาน</button>
        <button type="button" role="tab" aria-selected={manager} onClick={() => setMode("manager")}>HR / ผู้บริหาร</button>
      </div>
      <p>{manager ? "ใช้บัญชีเดียวกับ HR Dashboard" : "เข้าสู่บัญชีพนักงาน Work HR"}</p>

      <form key={mode} className="login-form" action={manager ? mgrAction : empAction} aria-busy={pending}>
        <label>
          {manager ? "ชื่อผู้ใช้" : "รหัสพนักงาน"}
          {manager
            ? <input name="username" autoComplete="username" autoCapitalize="none" spellCheck={false} required />
            : <input name="employeeCode" autoComplete="username" autoCapitalize="characters" spellCheck={false} required />}
        </label>
        <label>
          รหัสผ่าน
          <input name="password" type="password" autoComplete="current-password" required />
        </label>
        {error && <p className="login-error" role="alert">{error}</p>}
        <button type="submit" disabled={pending}>{pending ? "กำลังเข้าสู่ระบบ…" : "เข้าสู่ระบบ"}</button>
      </form>
      <p className="login-help"><a href="/privacy" style={{ textDecoration: "underline" }}>นโยบายความเป็นส่วนตัว</a></p>
      <p className="login-help">{manager ? "ลืมรหัสผ่าน? ให้ผู้บริหารรีเซ็ตที่ HR Dashboard" : "ลืมรหัสผ่าน? ติดต่อฝ่ายบุคคลเพื่อรีเซ็ต"}</p>
    </section>
  );
}
