/**
 * Document text templates (certificates). `{name}` style placeholders are filled in, `**text**` is bold,
 * every line is its own paragraph. Keep this file identical in hrappwooyou and hrdashboard (src/lib/doc-template.ts).
 */
export type Seg = { text: string; bold: boolean };

export const TEMPLATE_VARS: { key: string; label: string }[] = [
  { key: "name", label: "ชื่อ-สกุล (พร้อมคำนำหน้า)" },
  { key: "idCard", label: "เลขประจำตัวประชาชน (ซ่อนบางหลัก)" },
  { key: "company", label: "ชื่อบริษัท" },
  { key: "position", label: "ตำแหน่ง" },
  { key: "branch", label: "สาขา" },
  { key: "startDate", label: "วันเริ่มงาน" },
  { key: "tenure", label: "อายุงาน" },
  { key: "since", label: "วันเริ่มนับวันทำงานจริง (6 เดือนล่าสุด)" },
  { key: "workedDays", label: "จำนวนวันที่มาทำงานจริง" },
  { key: "salary", label: "เงินเดือน" },
  { key: "allowanceText", label: "ข้อความค่าตำแหน่ง (ว่างถ้าไม่มี)" },
  { key: "income", label: "รายได้รวมต่อเดือน" },
  { key: "incomeText", label: "รายได้รวม (ตัวอักษร)" },
  { key: "today", label: "วันที่ออกเอกสาร" },
];

export const SAMPLE_VARS: Record<string, string> = {
  name: "นายสมชาย ใจดี", idCard: "1-2345-xxxxx-12-3", company: "บริษัท ตัวอย่าง จำกัด", position: "พนักงานขาย", branch: "สาขาลาดพร้าว",
  startDate: "1 เมษายน 2566", tenure: "3 ปี 8 เดือน", since: "8 มิถุนายน 2569", workedDays: "112", salary: "15,000.00", allowanceText: "", income: "15,000.00",
  incomeText: "หนึ่งหมื่นห้าพันบาทถ้วน", today: "8 ธันวาคม 2569",
};

export function fillTemplate(body: string, vars: Record<string, string>): Seg[][] {
  const filled = body.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? vars[k] : m));
  return filled
    .split("\n")
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => p.split("**").map((text, i) => ({ text, bold: i % 2 === 1 })).filter((s) => s.text));
}
