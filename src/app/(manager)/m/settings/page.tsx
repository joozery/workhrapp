import Link from "next/link";
import { Field, MForm } from "@/components/m-form";
import { requireManager } from "@/lib/current-manager";
import { collections } from "@/lib/mongodb";
import { saveLeaveQuota, saveWorkSettings } from "../manage-actions";
import { savePermissions } from "../admin-actions";

export const metadata = { title: "ตั้งค่า | THR" };
export const instant = false;

const QUOTA = { sick: 30, personal: 3, other: 0 } as const; // annual (vacation) leave is retired
const LABEL = { sick: "ลาป่วย", personal: "ลากิจ", other: "ลาอื่นๆ" } as const;

export default async function Settings() {
  const me = await requireManager();
  const { settings } = await collections();
  const [work, quota, perm] = await Promise.all([settings.findOne({ _id: "work" }), settings.findOne({ _id: "leaveQuota" }), settings.findOne({ _id: "permissions" })]);
  const q = (k: keyof typeof QUOTA) => (typeof quota?.[k] === "number" ? (quota[k] as number) : QUOTA[k]);
  return (
    <main className="m-page">
      <Link href="/m/more" className="m-back">‹ เพิ่มเติม</Link>
      <h1 className="m-title">ตั้งค่า</h1>
      <div className="m-card">
        <strong>เวลาทำงาน</strong>
        <MForm action={saveWorkSettings} confirm={{ title: "บันทึกการตั้งค่าเวลาทำงาน?", description: "มีผลกับพนักงานทุกคนทันที" }}>
          <div className="m-row2">
            <Field label="เข้างาน"><input type="time" name="shiftStart" defaultValue={typeof work?.shiftStart === "string" ? work.shiftStart : "08:30"} required /></Field>
            <Field label="ออกงาน"><input type="time" name="shiftEnd" defaultValue={typeof work?.shiftEnd === "string" ? work.shiftEnd : "17:30"} required /></Field>
          </div>
          <Field label="วงเงินเบิกล่วงหน้า (% ของเงินเดือน)"><input type="number" name="advanceLimitPct" min={0} max={100} defaultValue={typeof work?.advanceLimitPct === "number" ? work.advanceLimitPct : 50} required /></Field>
          <Field label="ค่าปรับมาสาย (บาท/ครั้ง, 0 = ไม่ปรับ)"><input type="number" name="latePenalty" min={0} max={100000} step="0.01" defaultValue={typeof work?.latePenalty === "number" ? work.latePenalty : 0} /></Field>
          <div className="m-row2">
            <Field label="ผ่อนผัน: สายไม่เกิน (นาที)"><input type="number" name="lateGraceMinutes" min={0} max={120} defaultValue={typeof work?.lateGraceMinutes === "number" ? work.lateGraceMinutes : 0} /></Field>
            <Field label="ไม่ปรับ N ครั้งแรก/เดือน"><input type="number" name="lateFreeCount" min={0} max={31} defaultValue={typeof work?.lateFreeCount === "number" ? work.lateFreeCount : 0} /></Field>
          </div>
        </MForm>
      </div>
      <div className="m-card">
        <strong>สิทธิ์วันลาต่อปี (0 = ไม่จำกัด)</strong>
        <MForm action={saveLeaveQuota} confirm={{ title: "บันทึกสิทธิ์วันลา?", description: "ใช้ตรวจใบลาที่บันทึกหรืออนุมัติต่อจากนี้" }}>
          <div className="m-row2">{(Object.keys(QUOTA) as (keyof typeof QUOTA)[]).map((k) => <Field key={k} label={LABEL[k]}><input type="number" name={k} min={0} max={365} defaultValue={q(k)} required /></Field>)}</div>
        </MForm>
      </div>
      <div className="m-card m-menu" style={{ padding: 0 }}>
        <Link href="/m/settings/branches">สาขาและอัตราค่าคอมมิชชัน</Link>
        {me.role === "executive" && <Link href="/m/settings/users">ผู้ใช้ Dashboard</Link>}
      </div>
      {me.role === "executive" && (
        <div className="m-card">
          <strong>สิทธิ์การมองเห็นเงินเดือน</strong>
          <MForm action={savePermissions} confirm={{ title: "เปลี่ยนสิทธิ์การมองเห็นเงินเดือนของ HR?", description: "มีผลทันทีกับผู้ใช้ HR ทุกคน" }}>
            <label className="m-check"><input type="checkbox" name="hrSeesSalary" defaultChecked={(perm as { hrSeesSalary?: boolean } | null)?.hrSeesSalary !== false} />ให้ HR เห็นตัวเลขเงินเดือน</label>
          </MForm>
        </div>
      )}
      <p className="m-meta">การเชื่อมต่อ AI/Push/เครื่องสแกน ตั้งค่าที่ HR Dashboard</p>
    </main>
  );
}
