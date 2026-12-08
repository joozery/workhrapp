import Link from "next/link";
import { notFound } from "next/navigation";
import { EmployeeFields } from "@/components/employee-fields";
import { MForm } from "@/components/m-form";
import { canSeePay, requireManager } from "@/lib/current-manager";
import { activeStaff, SAFE } from "@/lib/manager-data";
import { collections } from "@/lib/mongodb";
import { saveEmployee } from "../../../manage-actions";

export const metadata = { title: "แก้ไขพนักงาน | Work HR" };
export const instant = false;

export default async function EditEmployee({ params }: { params: Promise<{ id: string }> }) {
  const me = await requireManager();
  const { id } = await params;
  const e = await (await collections()).employees.findOne({ _id: id }, { projection: SAFE });
  if (!e) notFound();
  const { branchList } = await activeStaff();
  return (
    <main className="m-page">
      <Link href={`/m/employees/${id}`} className="m-back">‹ {e.firstName}</Link>
      <h1 className="m-title">แก้ไขข้อมูลพนักงาน</h1>
      <MForm action={saveEmployee} done={`/m/employees/${id}`} confirm={{ title: `บันทึกการแก้ไขข้อมูลของ ${e.firstName}?`, description: "การเปลี่ยนเงินเดือนหรือสาขามีผลกับการคำนวณเงินเดือนที่ยังไม่ปิดงวด" }}>
        <input type="hidden" name="id" value={id} />
        <EmployeeFields v={e} branches={branchList} seesPay={await canSeePay(me.role)} />
        <label className="m-check"><input type="checkbox" name="active" defaultChecked={e.active} />ยังทำงานอยู่ (เอาออกเมื่อลาออก)</label>
      </MForm>
    </main>
  );
}
