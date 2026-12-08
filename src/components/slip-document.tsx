import { company } from "@/lib/mock";
import type { CurrentEmployee } from "@/lib/current-employee";
import { baht, bahtText, thaiDate, thaiMonth } from "@/lib/format";
import type { PayslipData } from "@/lib/mongodb";

export function SlipDocument({ employee: e, month, slip }: { employee: CurrentEmployee; month: string; slip: PayslipData }) {
    return (
    <div className="a4">
      <div style={{ textAlign: "center", marginBottom: 12 }}>
        <div style={{ fontSize: 18, fontWeight: 700 }}>{company.name}</div>
        <div style={{ fontSize: 12 }}>{company.address}</div>
        <div style={{ fontSize: 16, fontWeight: 700, marginTop: 8 }}>ใบแจ้งเงินเดือน (Pay Slip)</div>
        <div>ประจำเดือน {thaiMonth(month)}</div>
      </div>

      <table className="slip-info" style={{ marginBottom: 12 }}>
        <tbody>
          <tr><td>รหัสพนักงาน: {e.code}</td><td>ชื่อ-สกุล: {e.prefix}{e.firstName} {e.lastName}</td></tr>
          <tr><td>ตำแหน่ง: {e.position}</td><td>สาขา: {e.branch?.name}</td></tr>
          <tr><td>บัญชีรับเงิน: {e.bankName ?? "—"}</td><td>วันเริ่มงาน: {thaiDate(e.startDate)}</td></tr>
        </tbody>
      </table>

      <div className="slip-split">
        <table>
          <thead><tr style={{ background: "#f1f1f1" }}><th>รายได้</th><th className="num">จำนวนเงิน</th></tr></thead>
          <tbody>
            {slip.earnings.map((l, i) => <tr key={i}><td>{l.label}</td><td className="num">{baht(l.amount)}</td></tr>)}
            <tr style={{ fontWeight: 700 }}><td>รวมรายได้</td><td className="num">{baht(slip.totalEarnings)}</td></tr>
          </tbody>
        </table>
        <table>
          <thead><tr style={{ background: "#f1f1f1" }}><th>รายการหัก</th><th className="num">จำนวนเงิน</th></tr></thead>
          <tbody>
            {slip.deductions.length === 0 && <tr><td colSpan={2} style={{ color: "#777" }}>ไม่มีรายการหัก</td></tr>}
            {slip.deductions.map((l, i) => <tr key={i}><td>{l.label}</td><td className="num">{baht(l.amount)}</td></tr>)}
            <tr style={{ fontWeight: 700 }}><td>รวมรายการหัก</td><td className="num">{baht(slip.totalDeductions)}</td></tr>
          </tbody>
        </table>
      </div>
      <table className="slip-net">
        <tbody>
          <tr style={{ fontWeight: 700, background: "#f1f1f1" }}>
            <td>เงินได้สุทธิ</td>
            <td className="num" style={{ fontSize: 16 }}>{baht(slip.net)} บาท</td>
          </tr>
          <tr><td colSpan={2} style={{ textAlign: "center" }}>({bahtText(slip.net)})</td></tr>
        </tbody>
      </table>

      <div className="slip-sign" style={{ marginTop: 40, display: "flex", justifyContent: "space-between", fontSize: 13 }}>
        <div style={{ textAlign: "center" }}>........................................<br />ผู้รับเงิน</div>
        <div style={{ textAlign: "center" }}>........................................<br />ผู้จ่ายเงิน</div>
      </div>
      <div style={{ marginTop: 16, fontSize: 11, color: "#666" }}>เอกสารนี้ออกโดยระบบ Work HR</div>
    </div>
  );
}
