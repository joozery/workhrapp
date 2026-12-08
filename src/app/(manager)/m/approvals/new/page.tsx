import Link from "next/link";
import { Field, MForm } from "@/components/m-form";
import { requireManager } from "@/lib/current-manager";
import { activeStaff, fullName, todayBangkok } from "@/lib/manager-data";
import { createAdvanceFor, createLeaveFor } from "../../manage-actions";

export const metadata = { title: "บันทึกแทนพนักงาน | Work HR" };
export const instant = false;

export default async function NewOnBehalf({ searchParams }: { searchParams: Promise<{ kind?: string }> }) {
  await requireManager();
  const { kind } = await searchParams;
  const advance = kind === "advance";
  const { staff } = await activeStaff();
  const today = todayBangkok();
  const who = <Field label="พนักงาน"><select name="employee" required defaultValue="">{[<option key="" value="" disabled>เลือกพนักงาน</option>, ...staff.map((e) => <option key={e._id} value={e._id}>{e.code} · {fullName(e)}</option>)]}</select></Field>;
  return (
    <main className="m-page">
      <Link href="/m/approvals" className="m-back">‹ อนุมัติ</Link>
      <h1 className="m-title">บันทึกแทนพนักงาน</h1>
      <div className="m-chips">
        <Link className="m-chip" href="/m/approvals/new" aria-current={!advance}>ใบลา</Link>
        <Link className="m-chip" href="/m/approvals/new?kind=advance" aria-current={advance}>เบิกเงินล่วงหน้า</Link>
      </div>
      {advance ? (
        <MForm key="adv" action={createAdvanceFor} done="/m/approvals?tab=requests" submitLabel="บันทึกคำขอ" confirm={{ title: "บันทึกคำขอเบิกเงินแทนพนักงาน?", description: "คำขอจะเข้าสู่รายการรออนุมัติ" }}>
          {who}
          <Field label="จำนวนเงิน (บาท)"><input type="number" name="amount" min={1} step={1} inputMode="numeric" required /></Field>
          <Field label="หมายเหตุ"><input name="note" maxLength={300} /></Field>
          <label className="m-check"><input type="checkbox" name="approveNow" />อนุมัติทันที</label>
        </MForm>
      ) : (
        <MForm key="leave" action={createLeaveFor} done="/m/approvals?tab=leave" submitLabel="บันทึกใบลา" confirm={{ title: "บันทึกใบลาแทนพนักงาน?", description: "ระบบจะเช็กสิทธิ์วันลาและวันซ้อนก่อนบันทึก" }}>
          {who}
          <Field label="ประเภทการลา"><select name="type" defaultValue="personal"><option value="annual">ลาพักร้อน</option><option value="sick">ลาป่วย</option><option value="personal">ลากิจ</option><option value="other">ลาอื่นๆ</option></select></Field>
          <div className="m-row2"><Field label="ตั้งแต่"><input type="date" name="startDate" defaultValue={today} required /></Field><Field label="ถึง"><input type="date" name="endDate" defaultValue={today} required /></Field></div>
          <Field label="เหตุผล"><input name="reason" maxLength={300} /></Field>
          <label className="m-check"><input type="checkbox" name="approveNow" />อนุมัติทันที</label>
        </MForm>
      )}
    </main>
  );
}
