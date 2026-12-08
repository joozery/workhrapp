import Link from "next/link";
import { Field, MForm } from "@/components/m-form";
import { requireManager } from "@/lib/current-manager";
import { activeStaff, fullName, todayBangkok } from "@/lib/manager-data";
import { createTask } from "../../manage-actions";

export const metadata = { title: "มอบหมายงาน | Work HR" };
export const instant = false;

export default async function NewTask() {
  await requireManager();
  const { staff } = await activeStaff();
  return (
    <main className="m-page">
      <Link href="/m/tasks" className="m-back">‹ งานที่มอบหมาย</Link>
      <h1 className="m-title">มอบหมายงานใหม่</h1>
      <MForm action={createTask} done="/m/tasks" submitLabel="มอบหมายงาน" confirm={{ title: "มอบหมายงานนี้?", description: "พนักงานจะเห็นงานในแอปทันที", confirmLabel: "มอบหมาย" }}>
        <Field label="พนักงาน"><select name="employee" required defaultValue="">{[<option key="" value="" disabled>เลือกพนักงาน</option>, ...staff.map((e) => <option key={e._id} value={e._id}>{e.code} · {fullName(e)}</option>)]}</select></Field>
        <Field label="ชื่องาน"><input name="title" maxLength={120} required /></Field>
        <Field label="รายละเอียด"><textarea name="description" maxLength={1000} /></Field>
        <div className="m-row2">
          <Field label="ความสำคัญ"><select name="priority" defaultValue="normal"><option value="low">ต่ำ</option><option value="normal">ปกติ</option><option value="high">สูง</option><option value="urgent">ด่วน</option></select></Field>
          <Field label="กำหนดส่ง"><input type="date" name="dueDate" min={todayBangkok()} required /></Field>
        </div>
      </MForm>
    </main>
  );
}
