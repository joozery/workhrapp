import Link from "next/link";
import { Field, MForm } from "@/components/m-form";
import { requireManager } from "@/lib/current-manager";
import { collections } from "@/lib/mongodb";
import { saveBranch } from "../../admin-actions";

export const metadata = { title: "สาขา | Work HR" };
export const instant = false;

export default async function Branches() {
  await requireManager();
  const { branches, employees } = await collections();
  const [list, counts] = await Promise.all([branches.find().sort({ _id: 1 }).toArray(), employees.aggregate<{ _id: string; n: number }>([{ $match: { active: true } }, { $group: { _id: "$branchId", n: { $sum: 1 } } }]).toArray()]);
  const n = new Map(counts.map((c) => [c._id, c.n]));
  return (
    <main className="m-page">
      <Link href="/m/settings" className="m-back">‹ ตั้งค่า</Link>
      <h1 className="m-title">สาขา</h1>
      <div className="m-list">
        {list.map((b) => (
          <details key={b._id} className="m-card">
            <summary style={{ cursor: "pointer", fontWeight: 700 }}>{b.name}<span className="m-meta"> · {n.get(b._id) ?? 0} คน · ค่าคอม {Math.round(b.commissionRate * 10000) / 100}%</span></summary>
            <div style={{ marginTop: 12 }}>
              <MForm action={saveBranch} confirm={{ title: `บันทึกการแก้ไขสาขา "${b.name}"?`, description: "อัตราค่าคอมใหม่ใช้กับเงินเดือนที่ยังไม่ปิดงวด" }}>
                <input type="hidden" name="id" value={b._id} />
                <Field label="ชื่อสาขา"><input name="name" defaultValue={b.name} maxLength={60} required /></Field>
                <Field label="ค่าคอมมิชชัน (% ของยอดขาย)"><input type="number" name="commissionPercent" min={0} max={20} step="0.01" defaultValue={Math.round(b.commissionRate * 10000) / 100} required /></Field>
              </MForm>
            </div>
          </details>
        ))}
      </div>
      <div className="m-card">
        <strong>เพิ่มสาขา</strong>
        <MForm action={saveBranch} submitLabel="เพิ่มสาขา" confirm={{ title: "เพิ่มสาขาใหม่?" }}>
          <Field label="ชื่อสาขา"><input name="name" maxLength={60} required /></Field>
          <Field label="ค่าคอมมิชชัน (%)"><input type="number" name="commissionPercent" min={0} max={20} step="0.01" defaultValue={2} required /></Field>
        </MForm>
      </div>
    </main>
  );
}
