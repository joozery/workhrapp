import { company } from "@/lib/mock";
import type { CurrentEmployee } from "@/lib/current-employee";
import { maskIdCard, todayBangkok } from "@/lib/attendance";
import { baht, bahtText, thaiDate } from "@/lib/format";
import { tenure, tenureText } from "@/lib/payroll";

type Props = { employee: CurrentEmployee; idCard?: string; workedDays: number; since: string; kind: "work" | "salary" };

export function CertificateDocument({ employee: e, idCard, workedDays, since, kind }: Props) {
  const today = todayBangkok();
  const t = tenure(e.startDate, today);
  const income = e.salary + e.positionAllowance;

  return (
    <article className="a4 certificate-document" aria-labelledby="certificate-title">
      <header className="certificate-issuer">
        <div className="certificate-company">{company.name}</div>
        <div className="certificate-address">{company.address}</div>
      </header>
      <div className="certificate-date">วันที่ {thaiDate(today)}</div>
      <h1 id="certificate-title" className="certificate-title">
        {kind === "salary" ? "หนังสือรับรองเงินเดือน" : "หนังสือรับรองการทำงาน"}
      </h1>

      <p>
        หนังสือฉบับนี้ให้ไว้เพื่อรับรองว่า <b>{e.prefix}{e.firstName} {e.lastName}</b> เลขประจำตัวประชาชน {maskIdCard(idCard)} เป็นพนักงานของ{company.name}
        {" "}ตำแหน่ง <b>{e.position}</b> สังกัด{e.branch?.name} ตั้งแต่วันที่ {thaiDate(e.startDate)} จนถึงปัจจุบัน
        รวมอายุงาน <b>{tenureText(t)}</b>
        {" "}โดยตั้งแต่วันที่ {thaiDate(since < e.startDate ? e.startDate : since)} ถึงปัจจุบัน ได้มาปฏิบัติงานจริงรวม {workedDays} วัน
      </p>

      {kind === "salary" && (
        <p>
          ปัจจุบันได้รับเงินเดือนเดือนละ {baht(e.salary)} บาท
          {e.positionAllowance > 0 && <> และค่าตำแหน่งเดือนละ {baht(e.positionAllowance)} บาท</>}
          {" "}รวมรายได้ประจำเดือนละ <b>{baht(income)} บาท ({bahtText(income)})</b> ไม่รวมค่าคอมมิชชั่นซึ่งผันแปรตามยอดขาย
        </p>
      )}

      <p>ให้ไว้ ณ วันที่ {thaiDate(today)} เพื่อใช้เป็นหลักฐานประกอบตามความประสงค์ของพนักงาน</p>

      <div className="certificate-signature">
        ........................................<br />({company.signerName})<br />{company.signerTitle}
      </div>
    </article>
  );
}
