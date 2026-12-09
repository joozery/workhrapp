import type { StoredFile } from "./storage";

/**
 * Letterhead, signature and wording of the documents employees open in the app (certificates, payslips).
 * Stored in `settings` as _id "documents", edited in the HR dashboard. Until HR saves, the defaults below apply.
 * Keep the types/defaults identical in hrappwooyou and hrdashboard (src/lib/doc-settings.ts).
 */
export type CertText = { title: string; body: string };
export type DocSettings = {
  company: { name: string; address: string; taxId: string; phone: string };
  logo?: StoredFile;
  signer: { name: string; title: string; image?: StoredFile };
  certificate: { work: CertText; salary: CertText };
  slip: { title: string; footer: string; receiverLabel: string; payerLabel: string };
};

export const documentSettingsId = (branchId?: string) => branchId ? `documents:branch:${branchId}` : "documents";

const P1 = "หนังสือฉบับนี้ให้ไว้เพื่อรับรองว่า **{name}** เลขประจำตัวประชาชน {idCard} เป็นพนักงานของ{company} ตำแหน่ง **{position}** สังกัด{branch} ตั้งแต่วันที่ {startDate} จนถึงปัจจุบัน รวมอายุงาน **{tenure}** โดยตั้งแต่วันที่ {since} ถึงปัจจุบัน ได้มาปฏิบัติงานจริงรวม {workedDays} วัน";
const P3 = "ให้ไว้ ณ วันที่ {today} เพื่อใช้เป็นหลักฐานประกอบตามความประสงค์ของพนักงาน";
export const DEFAULT_DOCS: DocSettings = {
  company: { name: "บริษัท ตัวอย่าง จำกัด", address: "99/9 ถนนตัวอย่าง แขวงตัวอย่าง เขตตัวอย่าง กรุงเทพฯ 10000", taxId: "", phone: "" },
  signer: { name: "นายเจ้าของ ตัวอย่าง", title: "กรรมการผู้จัดการ" },
  certificate: {
    work: { title: "หนังสือรับรองการทำงาน", body: `${P1}\n${P3}` },
    salary: {
      title: "หนังสือรับรองเงินเดือน",
      body: `${P1}\nปัจจุบันได้รับเงินเดือนเดือนละ {salary} บาท{allowanceText} รวมรายได้ประจำเดือนละ **{income} บาท ({incomeText})** ไม่รวมค่าคอมมิชชั่นซึ่งผันแปรตามยอดขาย\n${P3}`,
    },
  },
  slip: { title: "ใบแจ้งเงินเดือน (Pay Slip)", footer: "เอกสารนี้ออกโดยระบบ THR", receiverLabel: "ผู้รับเงิน", payerLabel: "ผู้จ่ายเงิน" },
};

const str = (v: unknown, fallback: string, max: number) => (typeof v === "string" && v.trim() ? v.slice(0, max) : fallback);
const optStr = (v: unknown, fallback: string, max: number) => (typeof v === "string" ? v.slice(0, max) : fallback);
const file = (v: unknown): StoredFile | undefined => {
  const f = v as Partial<StoredFile> | undefined;
  return f && typeof f.key === "string" && typeof f.name === "string" && typeof f.type === "string" ? (f as StoredFile) : undefined;
};

/** Merge whatever is stored over the defaults, field by field, so a half-filled or old document never breaks a page. */
export function mergeDocSettings(raw: Record<string, unknown> | null | undefined, fallback: DocSettings = DEFAULT_DOCS): DocSettings {
  const d = fallback;
  const o = (k: string) => (raw?.[k] ?? {}) as Record<string, unknown>;
  const cert = (k: "work" | "salary"): CertText => {
    const c = ((o("certificate")[k] ?? {}) as Record<string, unknown>);
    return { title: str(c.title, d.certificate[k].title, 120), body: str(c.body, d.certificate[k].body, 4000) };
  };
  return {
    company: { name: str(o("company").name, d.company.name, 160), address: optStr(o("company").address, d.company.address, 400), taxId: optStr(o("company").taxId, d.company.taxId, 40), phone: optStr(o("company").phone, d.company.phone, 40) },
    logo: raw && "logo" in raw ? file(raw.logo) : d.logo,
    signer: { name: str(o("signer").name, d.signer.name, 120), title: optStr(o("signer").title, d.signer.title, 120), image: "image" in o("signer") ? file(o("signer").image) : d.signer.image },
    certificate: { work: cert("work"), salary: cert("salary") },
    slip: { title: str(o("slip").title, d.slip.title, 120), footer: optStr(o("slip").footer, d.slip.footer, 300), receiverLabel: str(o("slip").receiverLabel, d.slip.receiverLabel, 60), payerLabel: str(o("slip").payerLabel, d.slip.payerLabel, 60) },
  };
}
