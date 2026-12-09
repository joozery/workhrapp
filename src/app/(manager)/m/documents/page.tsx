import Link from "next/link";
import { ResetDocuments } from "@/components/reset-documents";
import { Field, MForm } from "@/components/m-form";
import { requireManager } from "@/lib/current-manager";
import { documentSettingsId } from "@/lib/doc-settings";
import { getDocSettings } from "@/lib/doc-settings-db";
import { collections } from "@/lib/mongodb";
import { saveDocuments } from "./actions";

export const metadata = { title: "เอกสาร/หัวกระดาษ | THR" };
export const instant = false;

export default async function Documents({ searchParams }: { searchParams: Promise<{ branch?: string }> }) {
  await requireManager();
  const { branches, settings } = await collections();
  const branchRows = await branches.find({}, { projection: { _id: 1, name: 1 } }).sort({ name: 1 }).toArray();
  const sel = (await searchParams).branch;
  const branchId = branchRows.some((b) => b._id === sel) ? (sel as string) : "";
  const [d, override] = await Promise.all([getDocSettings(branchId), branchId ? settings.findOne({ _id: documentSettingsId(branchId) }, { projection: { _id: 1 } }) : Promise.resolve(null)]);
  const q = branchId ? `&branch=${encodeURIComponent(branchId)}` : "";
  const v = d.logo?.key.slice(-6) ?? "";
  return (
    <main className="m-page">
      <Link href="/m/more" className="m-back">‹ เพิ่มเติม</Link>
      <div><h1 className="m-title">เอกสาร/หัวกระดาษ</h1><p className="m-sub">ใช้กับหนังสือรับรองและสลิปเงินเดือนที่พนักงานเปิดในแอป</p></div>
      <div className="m-chips">
        <Link className="m-chip" href="/m/documents" aria-current={!branchId}>แบบกลาง</Link>
        {branchRows.map((b) => <Link key={b._id} className="m-chip" href={`/m/documents?branch=${encodeURIComponent(b._id)}`} aria-current={branchId === b._id}>{b.name}</Link>)}
      </div>
      <p className="m-meta">{branchId ? (override ? "สาขานี้ใช้เทมเพลตเฉพาะสาขา" : "สาขานี้ยังใช้เทมเพลตกลาง กดบันทึกเพื่อสร้างแบบเฉพาะสาขา") : "สาขาที่ไม่มีเทมเพลตเฉพาะจะใช้แบบกลางนี้"}</p>
      <MForm key={branchId} action={saveDocuments} confirm={{ title: "บันทึกการตั้งค่าเอกสาร?", description: "เอกสารที่พนักงานเปิดต่อจากนี้จะใช้ค่าใหม่ทันที" }}>
        <div className="m-card" style={{ display: "grid", gap: 12 }}>
          <input type="hidden" name="branchId" value={branchId} />
          <strong>บริษัท</strong>
          <Field label="ชื่อบริษัท"><input name="companyName" defaultValue={d.company.name} maxLength={160} required /></Field>
          <Field label="ที่อยู่"><textarea name="companyAddress" defaultValue={d.company.address} maxLength={400} rows={3} /></Field>
          <Field label="เลขประจำตัวผู้เสียภาษี"><input name="taxId" defaultValue={d.company.taxId} maxLength={40} /></Field>
          <Field label="โทรศัพท์"><input name="phone" defaultValue={d.company.phone} maxLength={40} /></Field>
          <Field label="โลโก้ (JPG/PNG/WebP)">
            <>{d.logo && <img src={`/m/documents/asset/logo?v=${v}${q}`} alt="โลโก้ปัจจุบัน" style={{ maxHeight: 64, maxWidth: "100%", objectFit: "contain", justifySelf: "start" }} />}<input type="file" name="logoFile" accept="image/jpeg,image/png,image/webp" /></>
          </Field>
          {d.logo && <label className="m-check"><input type="checkbox" name="removeLogo" />ลบโลโก้ปัจจุบัน</label>}
        </div>
        <div className="m-card" style={{ display: "grid", gap: 12 }}>
          <strong>ผู้ลงนาม</strong>
          <Field label="ชื่อผู้ลงนาม"><input name="signerName" defaultValue={d.signer.name} maxLength={120} required /></Field>
          <Field label="ตำแหน่ง"><input name="signerTitle" defaultValue={d.signer.title} maxLength={120} /></Field>
          <Field label="ลายเซ็น (รูปพื้นโปร่งใสจะสวยสุด)">
            <>{d.signer.image && <img src={`/m/documents/asset/signature?v=${d.signer.image.key.slice(-6)}${q}`} alt="ลายเซ็นปัจจุบัน" style={{ maxHeight: 64, maxWidth: "100%", objectFit: "contain", justifySelf: "start" }} />}<input type="file" name="signatureFile" accept="image/jpeg,image/png,image/webp" /></>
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
      <ResetDocuments branchId={branchId} hasOverride={Boolean(override)} />
    </main>
  );
}
