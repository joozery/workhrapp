import { company, getBranch, fullName, monthAttendance, PAYROLL_MONTHS, TODAY, type Employee } from "@/lib/mock";
import { baht, bahtText, thaiDate, thaiMonth } from "@/lib/format";
import { tenure, tenureText } from "@/lib/payroll";

export function CertificateDocument({ employee: e, kind }: { employee: Employee; kind: "work" | "salary" }) {
  const t = tenure(e.startDate, TODAY);
  const months = [...PAYROLL_MONTHS].reverse();
  const workedDays = months
    .flatMap((m) => monthAttendance(e.id, m))
    .filter((d) => d.status === "present" || d.status === "late").length;
  const income = e.salary + e.positionAllowance;

  return (
    <article className="a4 certificate-document" aria-labelledby="certificate-title">
      <header className="certificate-issuer">
        <div className="certificate-company">{company.name}</div>
        <div className="certificate-address">{company.address}</div>
      </header>
      <div className="certificate-date">วันที่ {thaiDate(TODAY)}</div>
      <h1 id="certificate-title" className="certificate-title">
        {kind === "salary" ? "หนังสือรับรองเงินเดือน" : "หนังสือรับรองการทำงาน"}
      </h1>

      <p>
        หนังสือฉบับนี้ให้ไว้เพื่อรับรองว่า <b>{fullName(e)}</b> เลขประจำตัวประชาชน {e.idCardMasked} เป็นพนักงานของ{company.name}
        {" "}ตำแหน่ง <b>{e.position}</b> สังกัด{getBranch(e.branchId).name} ตั้งแต่วันที่ {thaiDate(e.startDate)} จนถึงปัจจุบัน
        รวมอายุงาน <b>{tenureText(t)}</b>
        {" "}โดยในช่วง {thaiMonth(months[0])} ถึง {thaiMonth(months[months.length - 1])} ได้มาปฏิบัติงานจริงรวม {workedDays} วัน
      </p>

      {kind === "salary" && (
        <p>
          ปัจจุบันได้รับเงินเดือนเดือนละ {baht(e.salary)} บาท
          {e.positionAllowance > 0 && <> และค่าตำแหน่งเดือนละ {baht(e.positionAllowance)} บาท</>}
          {" "}รวมรายได้ประจำเดือนละ <b>{baht(income)} บาท ({bahtText(income)})</b> ไม่รวมค่าคอมมิชชั่นซึ่งผันแปรตามยอดขาย
        </p>
      )}

      <p>ให้ไว้ ณ วันที่ {thaiDate(TODAY)} เพื่อใช้เป็นหลักฐานประกอบตามความประสงค์ของพนักงาน</p>

      <div className="certificate-signature">
        ........................................<br />({company.signerName})<br />{company.signerTitle}
      </div>
    </article>
  );
}
