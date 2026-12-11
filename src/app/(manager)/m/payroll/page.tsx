import Link from "next/link";
import { PayrollActions } from "@/components/payroll-actions";
import { Field, MForm } from "@/components/m-form";
import { todayBangkok } from "@/lib/attendance";
import { canSeePay, requireManager } from "@/lib/current-manager";
import { baht, thaiMonth } from "@/lib/format";
import { getPayroll } from "@/lib/manager-payroll";
import { collections } from "@/lib/mongodb";
import { saveAdjustment } from "../payroll-actions";

export const metadata = { title: "เงินเดือน | THR" };
export const instant = false;

const shift = (ym: string, by: number) => { const [y, m] = ym.split("-").map(Number); const d = new Date(Date.UTC(y, m - 1 + by, 1)); return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`; };

export default async function Payroll({ searchParams }: { searchParams: Promise<{ month?: string }> }) {
  const me = await requireManager();
  if (!(await canSeePay(me.role))) {
    return <main className="m-page"><h1 className="m-title">เงินเดือน</h1><p className="m-empty">ผู้บริหารปิดสิทธิ์การมองเห็นข้อมูลเงินเดือนของ HR ไว้</p></main>;
  }
  const cur = todayBangkok().slice(0, 7);
  const { month: raw } = await searchParams;
  const month = raw && /^\d{4}-(0[1-9]|1[0-2])$/.test(raw) && raw <= cur ? raw : cur;
  const [{ rows, closed, noPunchData }, ap] = await Promise.all([getPayroll(month), collections().then((c) => c.settings.findOne({ _id: `payrollApproval:${month}` }))]);
  const net = Math.round(rows.reduce((s, r) => s + r.slip.net, 0) * 100) / 100;
  const gross = rows.reduce((s, r) => s + r.slip.totalEarnings, 0);
  const approved = Boolean(ap?.approvedAt) && ap?.net === net;
  const num = (v?: number) => (v ? String(v) : "");

  return (
    <main className="m-page">
      <div><h1 className="m-title">เงินเดือน</h1><p className="m-sub">{closed ? `ปิดงวดแล้ว ${closed.at.slice(0, 10)} โดย ${closed.by}` : "ยังไม่ปิดงวด · ตัวเลขคำนวณสดจากข้อมูลปัจจุบัน"}</p></div>
      <div className="m-datebar">
        <Link href={`/m/payroll?month=${shift(month, -1)}`} aria-label="เดือนก่อนหน้า">‹</Link>
        <strong>{thaiMonth(`${month}-01`)}</strong>
        {month < cur ? <Link href={`/m/payroll?month=${shift(month, 1)}`} aria-label="เดือนถัดไป">›</Link> : <span style={{ width: 40 }} />}
      </div>
      <div className="m-tiles">
        <div className="m-tile"><span>รายได้รวม</span><strong style={{ fontSize: 20 }}>฿{baht(gross)}</strong></div>
        <div className="m-tile" data-tone="good"><span>จ่ายสุทธิ</span><strong style={{ fontSize: 20 }}>฿{baht(net)}</strong></div>
      </div>
      {noPunchData && !closed && <p className="m-meta">เดือนนี้ยังไม่มีข้อมูลสแกน ระบบจึงไม่หักขาดงานอัตโนมัติ</p>}
      {!closed && ap && <p className="m-meta">{approved ? "ผู้บริหารอนุมัติยอดนี้แล้ว" : ap.approvedAt ? "ตัวเลขเปลี่ยนไปหลังอนุมัติ ต้องขออนุมัติใหม่" : "ส่งขออนุมัติแล้ว รอผู้บริหาร"}</p>}
      {rows.length > 0 && <PayrollActions month={month} closed={Boolean(closed)} role={me.role} approved={approved} requested={Boolean(ap)} />}
      {rows.length === 0 && <p className="m-empty">ไม่มีพนักงานในงวดนี้</p>}
      <div className="m-list">
        {rows.map((r) => (
          <details key={r.employeeId} className="m-card">
            <summary style={{ cursor: "pointer", display: "flex", alignItems: "center", gap: 8 }}>
              <div className="m-grow"><div className="m-name">{r.name}</div><div className="m-meta">{r.code} · {r.branch}{r.absentDays ? ` · ขาด ${r.absentDays} วัน` : ""}</div></div>
              <strong>฿{baht(r.slip.net)}</strong>
            </summary>
            <div style={{ marginTop: 10, display: "grid", gap: 4, fontSize: 13 }}>
              {r.slip.earnings.filter((x) => x.amount).map((x) => <div key={x.label} style={{ display: "flex", justifyContent: "space-between" }}><span>{x.label}</span><span>{baht(x.amount)}</span></div>)}
              {r.slip.deductions.filter((x) => x.amount).map((x) => <div key={x.label} style={{ display: "flex", justifyContent: "space-between", color: "#b42318" }}><span>{x.label}</span><span>-{baht(x.amount)}</span></div>)}
            </div>
            {!closed && (
              <div style={{ marginTop: 12 }}>
                <MForm action={saveAdjustment} submitLabel="บันทึกรายการปรับปรุง" confirm={{ title: `บันทึกรายการปรับปรุงของ ${r.name}?`, description: "ถ้าอนุมัติยอดไปแล้ว ต้องขออนุมัติใหม่" }}>
                  <input type="hidden" name="month" value={month} />
                  <input type="hidden" name="employee" value={r.employeeId} />
                  <Field label="ค่าคอมมิชชั่น"><input type="number" name="commission" min={0} step="0.01" inputMode="decimal" defaultValue={num(r.adjustment?.commission)} /></Field>
                  <Field label="เบี้ยขยัน"><input type="number" name="diligence" min={0} step="0.01" inputMode="decimal" defaultValue={num(r.adjustment?.diligence ?? r.defaultDiligence)} /></Field>
                  <Field label="โบนัส"><input type="number" name="bonus" min={0} step="0.01" inputMode="decimal" defaultValue={num(r.adjustment?.bonus)} /></Field>
                  <Field label="รายได้อื่นๆ"><input type="number" name="otherEarnings" min={0} step="0.01" inputMode="decimal" defaultValue={num(r.adjustment?.otherEarnings)} /></Field>
                  <Field label="ภาษีหัก ณ ที่จ่าย"><input type="number" name="tax" min={0} step="0.01" inputMode="decimal" defaultValue={num(r.adjustment?.tax)} /></Field>
                  <Field label="หักอื่นๆ"><input type="number" name="otherDeductions" min={0} step="0.01" inputMode="decimal" defaultValue={num(r.adjustment?.otherDeductions)} /></Field>
                  <Field label={`วันขาดงาน (อัตโนมัติ ${r.autoAbsentDays} วัน · เว้นว่างเพื่อใช้ค่าอัตโนมัติ)`}><input type="number" name="absentDays" min={0} max={31} step={1} inputMode="numeric" defaultValue={r.adjustment?.absentDays ?? ""} /></Field>
                  <Field label="หมายเหตุ"><input name="note" maxLength={300} defaultValue={r.adjustment?.note ?? ""} /></Field>
                </MForm>
              </div>
            )}
          </details>
        ))}
      </div>
    </main>
  );
}
