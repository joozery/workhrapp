import Link from "next/link";
import { LoginEntry } from "@/components/login/login-entry";
import { WooBrand } from "@/components/woo-brand";
import { requireEmployee } from "@/lib/current-employee";
import { ChangePasswordForm } from "./change-password-form";

export const metadata = { title: "เปลี่ยนรหัสผ่าน | Work HR" };

export default async function ChangePasswordPage() {
  const me = await requireEmployee({ allowPasswordChange: true });
  return (
    <LoginEntry>
      <main className="login-shell">
        <div className="login-panel">
          <WooBrand />
          <section className="login-content" aria-labelledby="pw-heading">
            <h1 id="pw-heading">{me.mustChangePassword ? "ตั้งรหัสผ่านใหม่" : "เปลี่ยนรหัสผ่าน"}</h1>
            <p>{me.mustChangePassword ? "ฝ่ายบุคคลตั้งรหัสผ่านชั่วคราวให้คุณ กรุณาตั้งรหัสผ่านของคุณเองก่อนเริ่มใช้งาน" : `บัญชี ${me.code}`}</p>
            <ChangePasswordForm forced={Boolean(me.mustChangePassword)} />
            {!me.mustChangePassword && <p className="login-note"><Link href="/profile">ยกเลิก</Link></p>}
          </section>
        </div>
      </main>
    </LoginEntry>
  );
}
