import { company, getBranch, fullName } from "@/lib/mock";
import { baht, bahtText, thaiDate, thaiMonth } from "@/lib/format";
import type { Payslip } from "@/lib/payroll";

export function SlipDocument({ slip }: { slip: Payslip }) {
  const e = slip.employee;
  const rows = Math.max(slip.earnings.length, slip.deductions.length);
  return (
    <div className="a4">
      <div style={{ textAlign: "center", marginBottom: 12 }}>
        <div style={{ fontSize: 18, fontWeight: 700 }}>{company.name}</div>
        <div style={{ fontSize: 12 }}>{company.address}</div>
        <div style={{ fontSize: 16, fontWeight: 700, marginTop: 8 }}>ใบแจ้งเงินเดือน (Pay Slip)</div>
        <div>ประจำเดือน {thaiMonth(slip.month)}</div>
      </div>

      <table style={{ marginBottom: 12 }}>
        <tbody>
          <tr><td>รหัสพนักงาน: {e.code}</td><td>ชื่อ-สกุล: {fullName(e)}</td></tr>
          <tr><td>ตำแหน่ง: {e.position}</td><td>สาขา: {getBranch(e.branchId).name}</td></tr>
          <tr><td>บัญชีรับเงิน: {e.bank}</td><td>วันเริ่มงาน: {thaiDate(e.startDate)}</td></tr>
        </tbody>
      </table>

      <table>
        <thead>
          <tr style={{ background: "#f1f1f1" }}>
            <th>รายได้</th><th className="num">จำนวนเงิน</th><th>รายการหัก</th><th className="num">จำนวนเงิน</th>
          </tr>
        </thead>
        <tbody>
          {Array.from({ length: rows }, (_, i) => (
            <tr key={i}>
              <td>{slip.earnings[i]?.label}</td>
              <td className="num">{slip.earnings[i] && baht(slip.earnings[i].amount)}</td>
              <td>{slip.deductions[i]?.label}</td>
              <td className="num">{slip.deductions[i] && baht(slip.deductions[i].amount)}</td>
            </tr>
          ))}
          <tr style={{ fontWeight: 700 }}>
            <td>รวมรายได้</td><td className="num">{baht(slip.totalEarnings)}</td>
            <td>รวมรายการหัก</td><td className="num">{baht(slip.totalDeductions)}</td>
          </tr>
          <tr style={{ fontWeight: 700, background: "#f1f1f1" }}>
            <td colSpan={2}>เงินได้สุทธิ</td>
            <td colSpan={2} className="num" style={{ fontSize: 16 }}>{baht(slip.net)} บาท</td>
          </tr>
          <tr><td colSpan={4} style={{ textAlign: "center" }}>({bahtText(slip.net)})</td></tr>
        </tbody>
      </table>

      <div style={{ marginTop: 12, fontSize: 12 }}>
        <b>รายละเอียดค่าคอม:</b> ค่าคอมรวมจากสาขา {baht(slip.commissionGross)} บาท
        {slip.errorTotal > 0 && <> − หักค่าความผิดพลาด {baht(slip.errorTotal)} บาท ({slip.errorItems.map((x) => x.reason).join(", ")})</>}
        <br />
        <b>สถิติการทำงาน:</b> มาทำงาน {slip.attendance.worked} วัน · มาสาย {slip.attendance.late} ครั้ง ({slip.attendance.lateMinutes} นาที) · ลา {slip.attendance.leave} วัน · ขาด {slip.attendance.absent} วัน
      </div>

      <div style={{ marginTop: 40, display: "flex", justifyContent: "space-between", fontSize: 13 }}>
        <div style={{ textAlign: "center" }}>........................................<br />ผู้รับเงิน</div>
        <div style={{ textAlign: "center" }}>........................................<br />ผู้จ่ายเงิน</div>
      </div>
      <div style={{ marginTop: 16, fontSize: 11, color: "#666" }}>เอกสารนี้ออกโดยระบบ Work HR</div>
    </div>
  );
}
