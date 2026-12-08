import Link from "next/link";
import { EmployeeFields } from "@/components/employee-fields";
import { Field, MForm } from "@/components/m-form";
import { canSeePay, requireManager } from "@/lib/current-manager";
import { activeStaff } from "@/lib/manager-data";
import { saveEmployee } from "../../manage-actions";

export const metadata = { title: "เพิ่มพนักงาน | Work HR" };
export const instant = false;

export default async function NewEmployee() {
  const me = await requireManager();
  const { branchList } = await activeStaff();
  return (
    <main className="m-page">
      <Link href="/m/employees" className="m-back">‹ พนักงาน</Link>
      <h1 className="m-title">เพิ่มพนักงาน</h1>
      <MForm action={saveEmployee} done="/m/employees" submitLabel="เพิ่มพนักงาน" confirm={{ title: "เพิ่มพนักงานคนนี้?", description: "ระบบจะสร้างบัญชีเข้าใช้แอปตามรหัสผ่านที่ตั้งไว้ และพนักงานต้องเปลี่ยนรหัสผ่านตอนเข้าครั้งแรก", confirmLabel: "เพิ่มพนักงาน" }}>
        <div className="m-row2">
          <Field label="รหัสพนักงาน"><input name="code" autoCapitalize="characters" maxLength={20} required placeholder="EMP007" /></Field>
          <Field label="รหัสผ่านเริ่มต้น"><input name="password" type="text" autoComplete="off" minLength={8} required /></Field>
        </div>
        <EmployeeFields branches={branchList} seesPay={await canSeePay(me.role)} />
      </MForm>
    </main>
  );
}
