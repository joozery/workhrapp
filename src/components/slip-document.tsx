import type { DocSettings } from "@/lib/doc-settings";
import type { CurrentEmployee } from "@/lib/current-employee";
import { baht, bahtText, thaiDate, thaiMonth } from "@/lib/format";
import type { PayslipData } from "@/lib/mongodb";

export function SlipDocument({ employee: e, month, slip, docs }: { employee: CurrentEmployee; month: string; slip: PayslipData; docs: DocSettings }) {
  const { company, signer } = docs;
  return (
    <div className="a4">
      <div style={{ textAlign: "center", marginBottom: 24 }}>
        {docs.logo && /* eslint-disable-next-line @next/next/no-img-element */ <img src="/print-asset/logo" alt="" className="doc-logo" style={{ display: "block", margin: "0 auto 10px", height: 64, width: "auto", maxWidth: 220, objectFit: "contain" }} />}
        <div style={{ fontSize: 26, fontWeight: 700 }}>{company.name}</div>
        <div style={{ fontSize: 14 }}>{company.address}</div>
        {(company.taxId || company.phone) && <div style={{ fontSize: 13 }}>{[company.taxId && `เลขประจำตัวผู้เสียภาษี ${company.taxId}`, company.phone && `โทร ${company.phone}`].filter(Boolean).join(" · ")}</div>}
        <div style={{ fontSize: 21, fontWeight: 700, marginTop: 18 }}>{docs.slip.title}</div>
        <div>ประจำเดือน {thaiMonth(month)}</div>
      </div>

      <table className="slip-info" style={{ marginBottom: 22 }}>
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
            <td className="num" style={{ fontSize: 21 }}>{baht(slip.net)} บาท</td>
          </tr>
          <tr><td colSpan={2} style={{ textAlign: "center" }}>({bahtText(slip.net)})</td></tr>
        </tbody>
      </table>

      <div className="slip-sign" style={{ marginTop: 90, display: "flex", justifyContent: "space-between", fontSize: 16 }}>
        <div style={{ textAlign: "center" }}>........................................<br />{docs.slip.receiverLabel}</div>
        <div style={{ textAlign: "center", position: "relative" }}>
          {signer.image && /* eslint-disable-next-line @next/next/no-img-element */ <img src="/print-asset/signature" alt="" className="doc-signature doc-signature-slip" style={{ position: "absolute", left: "50%", bottom: "100%", transform: "translateX(-50%)", margin: "0 0 -22px", height: 52, width: "auto", maxWidth: 170, objectFit: "contain" }} />}
          ........................................<br />{docs.slip.payerLabel}
        </div>
      </div>
      <div style={{ marginTop: 40, fontSize: 13, color: "#666" }}>{docs.slip.footer}</div>
    </div>
  );
}
