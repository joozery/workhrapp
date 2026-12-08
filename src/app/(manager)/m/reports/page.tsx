import Link from "next/link";
import { CalendarCheck, CalendarClock, CalendarOff, Download, FileText, Banknote } from "lucide-react";
import { todayBangkok } from "@/lib/attendance";
import { canSeePay, requireManager } from "@/lib/current-manager";
import { thaiMonth } from "@/lib/format";

export const metadata = { title: "รายงาน Excel | Work HR" };
export const instant = false;

const shift = (ym: string, by: number) => { const [y, m] = ym.split("-").map(Number); const d = new Date(Date.UTC(y, m - 1 + by, 1)); return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`; };

export default async function Reports({ searchParams }: { searchParams: Promise<{ month?: string }> }) {
  const me = await requireManager();
  const cur = todayBangkok().slice(0, 7);
  const { month: raw } = await searchParams;
  const month = raw && /^\d{4}-(0[1-9]|1[0-2])$/.test(raw) && raw <= cur ? raw : cur;
  const seesPay = await canSeePay(me.role);
  const items = [
    { type: "attendance", label: "สรุปการลงเวลา", hint: "วันทำงาน สาย ขาด ลา รายคน", icon: CalendarCheck },
    { type: "daily", label: "ลงเวลารายวัน", hint: "เวลาเข้า-ออกทุกวัน", icon: CalendarClock },
    { type: "leave", label: "ใบลา", hint: "ใบลาที่คาบเกี่ยวเดือนนี้", icon: CalendarOff },
    { type: "requests", label: "คำขอ", hint: "เบิกเงิน สลิป หนังสือรับรอง", icon: FileText },
    ...(seesPay ? [{ type: "payroll", label: "เงินเดือน", hint: "งวดที่ปิดแล้ว", icon: Banknote }] : []),
  ];
  return (
    <main className="m-page">
      <Link href="/m/more" className="m-back">‹ เพิ่มเติม</Link>
      <div><h1 className="m-title">รายงาน Excel</h1><p className="m-sub">ดาวน์โหลดข้อมูลรายเดือน</p></div>
      <div className="m-datebar">
        <Link href={`/m/reports?month=${shift(month, -1)}`} aria-label="เดือนก่อนหน้า">‹</Link>
        <strong>{thaiMonth(`${month}-01`)}</strong>
        {month < cur ? <Link href={`/m/reports?month=${shift(month, 1)}`} aria-label="เดือนถัดไป">›</Link> : <span style={{ width: 40 }} />}
      </div>
      <a className="m-fab-link" style={{ justifySelf: "stretch", minHeight: 48 }} href={`/m/reports/export?month=${month}`} download><Download size={18} />ดาวน์โหลดทั้งหมด ({items.length} ชีต)</a>
      <div className="m-list">
        {items.map(({ type, label, hint, icon: Icon }) => (
          <a key={type} className="m-row" href={`/m/reports/export?month=${month}&type=${type}`} download>
            <span className="m-avatar" style={{ borderRadius: 12 }}><Icon size={20} /></span>
            <div className="m-grow"><div className="m-name">{label}</div><div className="m-meta">{hint}</div></div>
            <Download size={18} aria-hidden="true" />
          </a>
        ))}
      </div>
    </main>
  );
}
