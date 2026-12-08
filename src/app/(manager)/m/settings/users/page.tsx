import Link from "next/link";
import { redirect } from "next/navigation";
import { UserDelete } from "@/components/user-delete";
import { Field, MForm } from "@/components/m-form";
import { requireManager } from "@/lib/current-manager";
import { collections } from "@/lib/mongodb";
import { saveUser } from "../../admin-actions";

export const metadata = { title: "ผู้ใช้ Dashboard | Work HR" };
export const instant = false;

export default async function Users() {
  const me = await requireManager();
  if (me.role !== "executive") redirect("/m/settings");
  const list = await (await collections()).users.find({}, { projection: { passwordHash: 0 } }).sort({ _id: 1 }).toArray();
  const role = (r: string) => (r === "executive" ? "ผู้บริหาร" : "HR");
  return (
    <main className="m-page">
      <Link href="/m/settings" className="m-back">‹ ตั้งค่า</Link>
      <div><h1 className="m-title">ผู้ใช้ Dashboard</h1><p className="m-sub">บัญชีเดียวกันใช้เข้าแอปและ Dashboard</p></div>
      <div className="m-list">
        {list.map((u) => (
          <details key={u._id} className="m-card">
            <summary style={{ cursor: "pointer", fontWeight: 700 }}>{u.name}<span className="m-meta"> · {u._id} · {role(u.role)}{u._id === me.id ? " (คุณ)" : ""}</span></summary>
            <div style={{ marginTop: 12, display: "grid", gap: 12 }}>
              <MForm action={saveUser} confirm={{ title: `บันทึกการแก้ไขผู้ใช้ "${u._id}"?`, description: "ถ้าตั้งรหัสผ่านใหม่ ผู้ใช้จะถูกออกจากระบบในทุกอุปกรณ์" }}>
                <input type="hidden" name="id" value={u._id} />
                <Field label="ชื่อที่แสดง"><input name="name" defaultValue={u.name} maxLength={60} required /></Field>
                <Field label="บทบาท"><select name="role" defaultValue={u.role}><option value="hr">HR</option><option value="executive">ผู้บริหาร</option></select></Field>
                <Field label="รหัสผ่านใหม่ (เว้นว่างถ้าไม่เปลี่ยน)"><input name="password" type="text" autoComplete="off" minLength={8} /></Field>
              </MForm>
              {u._id !== me.id && <UserDelete id={u._id} />}
            </div>
          </details>
        ))}
      </div>
      <div className="m-card">
        <strong>เพิ่มผู้ใช้</strong>
        <MForm action={saveUser} submitLabel="เพิ่มผู้ใช้" confirm={{ title: "เพิ่มผู้ใช้ Dashboard?", description: "ผู้ใช้นี้เข้าสู่ระบบได้ทันทีทั้ง Dashboard และแอป" }}>
          <Field label="ชื่อผู้ใช้"><input name="username" autoCapitalize="none" autoComplete="off" required placeholder="เช่น somchai" /></Field>
          <Field label="ชื่อที่แสดง"><input name="name" maxLength={60} required /></Field>
          <Field label="บทบาท"><select name="role" defaultValue="hr"><option value="hr">HR</option><option value="executive">ผู้บริหาร</option></select></Field>
          <Field label="รหัสผ่าน"><input name="password" type="text" autoComplete="off" minLength={8} required /></Field>
        </MForm>
      </div>
    </main>
  );
}
