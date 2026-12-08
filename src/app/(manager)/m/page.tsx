import Link from "next/link";
import { Badge } from "@radix-ui/themes";
import { CalendarClock, CheckCheck, ClipboardPlus, UserPlus, type LucideIcon } from "lucide-react";
import { StaffAvatar } from "@/components/staff-avatar";
import { StatusBadge } from "@/components/status-badge";
import { requireManager } from "@/lib/current-manager";
import { thaiDate } from "@/lib/format";
import { collections } from "@/lib/mongodb";
import { addDays, dayBoard, fullName, pendingCounts } from "@/lib/manager-data";

export const metadata = { title: "ภาพรวม | Work HR" };
export const instant = false;

export default async function ManagerHome() {
  const me = await requireManager();
  const { rows, today, holiday } = await dayBoard((await import("@/lib/attendance")).todayBangkok());
  const pending = await pendingCounts();
  const days = Array.from({ length: 7 }, (_, i) => addDays(today, i - 6));
  const week = await Promise.all(days.map(async (d) => { const b = await dayBoard(d); const w = b.rows.filter((r) => r.status !== "off"); return { d, pct: w.length ? Math.round((w.filter((r) => r.checkIn).length / w.length) * 100) : 0, off: w.length === 0 }; }));
  const { announcements } = await collections();
  const news = await announcements.find({}).sort({ createdAt: -1 }).limit(2).toArray();

  const working = rows.filter((r) => r.status !== "off");
  const scanned = working.filter((r) => r.checkIn);
  const late = rows.filter((r) => r.status === "late");
  const leave = rows.filter((r) => r.status === "leave");
  const missing = working.filter((r) => !r.checkIn && r.status === "absent");

  const pct = working.length ? Math.round((scanned.length / working.length) * 100) : 0;
  const R = 34, C = 2 * Math.PI * R;
  const QUICK: { href: string; label: string; icon: LucideIcon }[] = [
    { href: "/m/approvals", label: "อนุมัติ", icon: CheckCheck },
    { href: "/m/tasks/new", label: "มอบหมายงาน", icon: ClipboardPlus },
    { href: "/m/approvals/new", label: "บันทึกแทน", icon: CalendarClock },
    { href: "/m/employees/new", label: "เพิ่มพนักงาน", icon: UserPlus },
  ];
  const hour = Number(new Intl.DateTimeFormat("en-GB", { hour: "2-digit", hourCycle: "h23", timeZone: "Asia/Bangkok" }).format(new Date()));
  const greet = hour < 12 ? "อรุณสวัสดิ์" : hour < 17 ? "สวัสดีตอนบ่าย" : "สวัสดีตอนเย็น";

  return (
    <main className="m-page m-home">
      <section className="m-hero2">
        <div className="m-hero2-top">
          <div><p>{greet}</p><h1>{me.name}</h1><span>{thaiDate(today)}{holiday ? ` · ${holiday}` : ""}</span></div>
          <div className="m-ring" aria-label={`สแกนแล้ว ${pct}%`}>
            <svg viewBox="0 0 80 80" width="84" height="84" aria-hidden="true">
              <circle cx="40" cy="40" r={R} fill="none" stroke="#ffffff26" strokeWidth="8" />
              <circle cx="40" cy="40" r={R} fill="none" stroke="#ffdb00" strokeWidth="8" strokeLinecap="round" strokeDasharray={`${(C * pct) / 100} ${C}`} transform="rotate(-90 40 40)" />
            </svg>
            <b>{pct}%</b>
          </div>
        </div>
        <div className="m-hero2-stats">
          <Link href="/m/attendance"><b>{scanned.length}<small>/{working.length}</small></b><span>สแกนแล้ว</span></Link>
          <Link href="/m/attendance?filter=late"><b>{late.length}</b><span>มาสาย</span></Link>
          <Link href="/m/attendance?filter=absent"><b>{missing.length}</b><span>ยังไม่สแกน</span></Link>
          <Link href="/m/attendance?filter=leave"><b>{leave.length}</b><span>ลา</span></Link>
        </div>
      </section>

      <nav className="m-quick" aria-label="ทางลัด">
        {QUICK.map(({ href, label, icon: Icon }) => (
          <Link key={href} href={href}><span><Icon size={22} aria-hidden="true" /></span>{label}</Link>
        ))}
      </nav>

      <div className="m-card">
        <div className="m-card-head"><strong>รออนุมัติ</strong><Link href="/m/approvals">ดูทั้งหมด</Link></div>
        <div className="m-todo">
          {([["ใบลา", pending.leave, "leave"], ["คำขอ", pending.request, "requests"], ["งานรอตรวจ", pending.task, "tasks"]] as const).map(([label, n, tab]) => (
            <Link key={tab} href={`/m/approvals?tab=${tab}`} data-hot={n > 0}><b>{n}</b><span>{label}</span></Link>
          ))}
        </div>
      </div>

      <div className="m-card">
        <div className="m-card-head"><strong>อัตราการสแกน 7 วัน</strong><span className="m-meta">เฉลี่ย {Math.round(week.filter((w) => !w.off).reduce((a, w) => a + w.pct, 0) / Math.max(1, week.filter((w) => !w.off).length))}%</span></div>
        <div className="m-bars">
          {week.map((w) => (
            <div key={w.d} className="m-bar">
              <b>{w.off ? "–" : `${w.pct}%`}</b>
              <i data-today={w.d === today} style={{ height: `${Math.max(4, w.off ? 4 : w.pct * 0.6)}px` }} />
              <small>{new Intl.DateTimeFormat("th-TH", { weekday: "short" }).format(new Date(`${w.d}T00:00:00`))}</small>
            </div>
          ))}
        </div>
      </div>

      {(late.length > 0 || missing.length > 0) && (
        <div className="m-card">
          <div className="m-card-head"><strong>ควรติดตามวันนี้</strong><Link href="/m/attendance?filter=late">ดูทั้งหมด</Link></div>
          <div className="m-plain">
            {[...late, ...missing].slice(0, 5).map((r) => (
              <Link key={r.employee._id} href={`/m/employees/${r.employee._id}`} className="m-line">
                <StaffAvatar e={r.employee} size={38} />
                <div className="m-grow"><div className="m-name">{fullName(r.employee)}</div><div className="m-meta">{r.branch?.name} · {r.checkIn ? `เข้า ${r.checkIn}` : "ยังไม่สแกน"}</div></div>
                {r.status === "late" ? <StatusBadge status="late" /> : <Badge color="red" variant="soft">ยังไม่สแกน</Badge>}
              </Link>
            ))}
          </div>
        </div>
      )}

      {news.length > 0 && (
        <div className="m-card">
          <div className="m-card-head"><strong>ข่าวสารล่าสุด</strong><Link href="/m/announcements">จัดการ</Link></div>
          <div className="m-plain">
            {news.map((a) => <div key={a._id} className="m-line" style={{ display: "grid", gap: 2 }}><strong style={{ fontSize: 14 }}>{a.title}</strong><span className="m-meta" style={{ whiteSpace: "pre-wrap" }}>{a.body.slice(0, 110)}</span></div>)}
          </div>
        </div>
      )}
    </main>
  );
}
