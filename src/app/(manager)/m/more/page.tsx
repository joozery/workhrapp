import Link from "next/link";
import { Banknote, CalendarHeart, ChevronRight, ClipboardList, Megaphone, ScrollText, Settings, FileSpreadsheet, FileText } from "lucide-react";
import { LogoutManager } from "@/components/logout-manager";
import { requireManager } from "@/lib/current-manager";

export const metadata = { title: "เพิ่มเติม | Work HR" };
export const instant = false;

const ITEMS = [
  { href: "/m/payroll", label: "เงินเดือน", icon: Banknote },
  { href: "/m/tasks", label: "งานที่มอบหมาย", icon: ClipboardList },
  { href: "/m/documents", label: "เอกสาร/หัวกระดาษ", icon: FileText },
  { href: "/m/reports", label: "รายงาน Excel", icon: FileSpreadsheet },
  { href: "/m/announcements", label: "ข่าวสาร", icon: Megaphone },
  { href: "/m/holidays", label: "วันหยุดบริษัท", icon: CalendarHeart },
  { href: "/m/settings", label: "ตั้งค่า (เวลาทำงาน / สิทธิ์วันลา)", icon: Settings },
];

export default async function More() {
  const me = await requireManager();
  return (
    <main className="m-page">
      <div><h1 className="m-title">เพิ่มเติม</h1><p className="m-sub">{me.name} · {me.role === "executive" ? "ผู้บริหาร" : "HR"}</p></div>
      <div className="m-card m-menu" style={{ padding: 0 }}>
        {[...ITEMS, ...(me.role === "executive" ? [{ href: "/m/audit", label: "ประวัติการใช้งาน", icon: ScrollText }] : [])].map(({ href, label, icon: Icon }) => (
          <Link key={href} href={href}><Icon size={20} aria-hidden="true" /><span style={{ flex: 1 }}>{label}</span><ChevronRight size={18} aria-hidden="true" /></Link>
        ))}
      </div>
      <p className="m-meta">เอกสาร/หัวกระดาษ การปิดงวดเงินเดือน และปรับปรุงรายการเงินเดือน อยู่ที่ HR Dashboard บนคอมพิวเตอร์</p>
      <div className="m-card m-menu" style={{ padding: 0 }}><a href="/privacy">นโยบายความเป็นส่วนตัว</a><LogoutManager /></div>
    </main>
  );
}
