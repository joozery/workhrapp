import Link from "next/link";
import { ResetDocuments } from "@/components/reset-documents";
import { Field, MForm } from "@/components/m-form";
import { requireManager } from "@/lib/current-manager";
import { getDocSettings } from "@/lib/doc-settings-db";
import { saveDocuments } from "./actions";

export const metadata = { title: "เอกสาร/หัวกระดาษ | Work HR" };
export const instant = false;

export default async function Documents() {
  await requireManager();
  const d = await getDocSettings();
  const v = d.logo?.key.slice(-6) ?? "";
  return (
    <main className="m-page">
      <Link href="/m/more" className="m-back">‹ เพิ่มเติม</Link>
      <div><h1 className="m-title">เอกสาร/หัวกระดาษ</h1><p className="m-sub">ใช้กับหนังสือรับรองและสลิปเงินเดือนที่พนักงานเปิดในแอป</p></div>
      <MForm action={saveDocuments} confirm={{ title: "บันทึกการตั้งค่าเอกสาร?", description: "เอกสารที่พนักงานเปิดต่อจากนี้จะใช้ค่าใหม่ทันที" }}>
        <div className="m-card" style={{ display: "grid", gap: 12 }}>
          <strong>บริษัท</strong>
          <Field label="ชื่อบริษัท"><input name="companyName" defaultValue={d.company.name} maxLength={160} required /></Field>
          <Field label="ที่อยู่"><textarea name="companyAddress" defaultValue={d.company.address} maxLength={400} rows={3} /></Field>
          <Field label="เลขประจำตัวผู้เสียภาษี"><input name="taxId" defaultValue={d.company.taxId} maxLength={40} /></Field>
          <Field label="โทรศัพท์"><input name="phone" defaultValue={d.company.phone} maxLength={40} /></Field>
          <Field label="โลโก้ (JPG/PNG/WebP)">
            <>{d.logo && <img src={`/m/documents/asset/logo?v=${v}`} alt="โลโก้ปัจจุบัน" style={{ maxHeight: 64, maxWidth: "100%", objectFit: "contain", justifySelf: "start" }} />}<input type="file" name="logoFile" accept="image/jpeg,image/png,image/webp" /></>
          </Field>
          {d.logo && <label className="m-check"><input type="checkbox" name="removeLogo" />ลบโลโก้ปัจจุบัน</label>}
        </div>
        <div className="m-card" style={{ display: "grid", gap: 12 }}>
          <strong>ผู้ลงนาม</strong>
          <Field label="ชื่อผู้ลงนาม"><input name="signerName" defaultValue={d.signer.name} maxLength={120} required /></Field>
          <Field label="ตำแหน่ง"><input name="signerTitle" defaultValue={d.signer.title} maxLength={120} /></Field>
          <Field label="ลายเซ็น (รูปพื้นโปร่งใสจะสวยสุด)">
            <>{d.signer.image && <img src="/m/documents/asset/signature" alt="ลายเซ็นปัจจุบัน" style={{ maxHeight: 64, maxWidth: "100%", objectFit: "contain", justifySelf: "start" }} />}<input type="file" name="signatureFile" accept="image/jpeg,image/png,image/webp" /></>
          </Field>
          {d.signer.image && <label className="m-check"><input type="checkbox" name="removeSignature" />ลบลายเซ็นปัจจุบัน</label>}
        </div>
        <div className="m-card" style={{ display: "grid", gap: 12 }}>
          <strong>หนังสือรับรองการทำงาน</strong>
          <Field label="หัวข้อ"><input name="certWorkTitle" defaultValue={d.certificate.work.title} maxLength={120} required /></Field>
          <Field label="เนื้อหา"><textarea name="certWorkBody" defaultValue={d.certificate.work.body} maxLength={4000} rows={9} required /></Field>
          <strong>หนังสือรับรองเงินเดือน</strong>
          <Field label="หัวข้อ"><input name="certSalaryTitle" defaultValue={d.certificate.salary.title} maxLength={120} required /></Field>
          <Field label="เนื้อหา"><textarea name="certSalaryBody" defaultValue={d.certificate.salary.body} maxLength={4000} rows={9} required /></Field>
          <p className="m-meta">ตัวแปร: {"{name} {idCard} {company} {position} {branch} {startDate} {tenure} {since} {workedDays} {salary} {income} {incomeText} {today}"} · **ตัวหนา**</p>
        </div>
        <div className="m-card" style={{ display: "grid", gap: 12 }}>
          <strong>สลิปเงินเดือน</strong>
          <Field label="หัวข้อ"><input name="slipTitle" defaultValue={d.slip.title} maxLength={120} required /></Field>
          <Field label="ข้อความท้ายสลิป"><input name="slipFooter" defaultValue={d.slip.footer} maxLength={300} /></Field>
          <Field label="ป้ายผู้รับเงิน"><input name="receiverLabel" defaultValue={d.slip.receiverLabel} maxLength={60} required /></Field>
          <Field label="ป้ายผู้จ่ายเงิน"><input name="payerLabel" defaultValue={d.slip.payerLabel} maxLength={60} required /></Field>
        </div>
      </MForm>
      <ResetDocuments />
    </main>
  );
}
