import { Field } from "./m-form";
import type { EmployeeDoc } from "@/lib/mongodb";

const DAYS = ["อาทิตย์", "จันทร์", "อังคาร", "พุธ", "พฤหัสบดี", "ศุกร์", "เสาร์"];

export function EmployeeFields({ v, branches, seesPay = true }: { v?: Partial<EmployeeDoc>; branches: { _id: string; name: string }[]; seesPay?: boolean }) {
  return (
    <>
      <div className="m-row2">
        <Field label="คำนำหน้า"><select name="prefix" defaultValue={v?.prefix ?? "นาย"}><option>นาย</option><option>นาง</option><option>นางสาว</option></select></Field>
        <Field label="ชื่อเล่น"><input name="nickname" defaultValue={v?.nickname} maxLength={30} /></Field>
      </div>
      <div className="m-row2">
        <Field label="ชื่อ"><input name="firstName" defaultValue={v?.firstName} maxLength={60} required /></Field>
        <Field label="นามสกุล"><input name="lastName" defaultValue={v?.lastName} maxLength={60} required /></Field>
      </div>
      <Field label="ตำแหน่ง"><input name="position" defaultValue={v?.position} maxLength={80} required /></Field>
      <div className="m-row2">
        <Field label="สาขา"><select name="branchId" defaultValue={v?.branchId ?? ""} required>{[<option key="" value="" disabled>เลือกสาขา</option>, ...branches.map((b) => <option key={b._id} value={b._id}>{b.name}</option>)]}</select></Field>
        <Field label="วันเริ่มงาน"><input type="date" name="startDate" defaultValue={v?.startDate} required /></Field>
      </div>
      <Field label="โทรศัพท์"><input name="phone" defaultValue={v?.phone} inputMode="tel" maxLength={30} /></Field>
      <Field label="วันหยุดประจำสัปดาห์"><select name="dayOff" defaultValue={String(v?.dayOff ?? 1)}>{DAYS.map((d, i) => <option key={d} value={i}>{d}</option>)}</select></Field>
      <div className="m-row2">
        <Field label="เข้างาน (เว้นว่าง = ตามบริษัท)"><input type="time" name="shiftStart" defaultValue={v?.shiftStart} /></Field>
        <Field label="ออกงาน"><input type="time" name="shiftEnd" defaultValue={v?.shiftEnd} /></Field>
      </div>
      {seesPay ? (
        <div className="m-row2">
          <Field label="เงินเดือน"><input type="number" name="salary" min={0} defaultValue={v?.salary ?? 0} inputMode="decimal" required /></Field>
          <Field label="ค่าตำแหน่ง"><input type="number" name="positionAllowance" min={0} defaultValue={v?.positionAllowance ?? 0} inputMode="decimal" /></Field>
          <Field label="เบี้ยขยัน"><input type="number" name="diligenceAllowance" min={0} step="0.01" defaultValue={v?.diligenceAllowance ?? 0} inputMode="decimal" /></Field>
        </div>
      ) : <><input type="hidden" name="salary" value={v?.salary ?? 0} /><input type="hidden" name="positionAllowance" value={v?.positionAllowance ?? 0} /><input type="hidden" name="diligenceAllowance" value={v?.diligenceAllowance ?? 0} /></>}
    </>
  );
}
