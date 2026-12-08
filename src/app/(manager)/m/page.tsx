import Link from "next/link";
import { Badge } from "@radix-ui/themes";
import { StaffAvatar } from "@/components/staff-avatar";
import { StatusBadge } from "@/components/status-badge";
import { requireManager } from "@/lib/current-manager";
import { thaiDate } from "@/lib/format";
import { collections } from "@/lib/mongodb";
import { dayBoard, fullName, pendingCounts } from "@/lib/manager-data";

export const metadata = { title: "ภาพรวม | Work HR" };
export const instant = false;

export default async function ManagerHome() {
  const me = await requireManager();
  const { rows, today, holiday } = await dayBoard((await import("@/lib/attendance")).todayBangkok());
  const pending = await pendingCounts();
  const { announcements } = await collections();
  const news = await announcements.find({}).sort({ createdAt: -1 }).limit(2).toArray();

  const working = rows.filter((r) => r.status !== "off");
  const scanned = working.filter((r) => r.checkIn);
  const late = rows.filter((r) => r.status === "late");
  const leave = rows.filter((r) => r.status === "leave");
  const missing = working.filter((r) => !r.checkIn && r.status === "absent");

  return (
    <main className="m-page">
      <div>
        <h1 className="m-title">สวัสดี {me.name}</h1>
        <p className="m-sub">{thaiDate(today)}{holiday ? ` · วันหยุด: ${holiday}` : ""}</p>
      </div>

      <div className="m-tiles">
        <Link href="/m/attendance" className="m-tile" data-tone="good"><span>สแกนแล้ว</span><strong>{scanned.length}/{working.length}</strong><small>ของพนักงานที่ต้องทำงานวันนี้</small></Link>
        <Link href="/m/attendance?filter=late" className="m-tile" data-tone={late.length ? "warn" : undefined}><span>มาสาย</span><strong>{late.length}</strong><small>คนวันนี้</small></Link>
        <Link href="/m/attendance?filter=absent" className="m-tile" data-tone={missing.length ? "bad" : undefined}><span>ยังไม่สแกน</span><strong>{missing.length}</strong><small>อาจยังไม่ถึงเวลาเข้างาน</small></Link>
        <Link href="/m/attendance?filter=leave" className="m-tile"><span>ลาวันนี้</span><strong>{leave.length}</strong><small>คน</small></Link>
      </div>

      <div className="m-section"><span>รออนุมัติ</span><Link href="/m/approvals">ดูทั้งหมด</Link></div>
      <div className="m-tiles">
        <Link href="/m/approvals?tab=leave" className="m-tile" data-tone={pending.leave ? "warn" : undefined}><span>ใบลา</span><strong>{pending.leave}</strong></Link>
        <Link href="/m/approvals?tab=requests" className="m-tile" data-tone={pending.request ? "warn" : undefined}><span>คำขอ</span><strong>{pending.request}</strong></Link>
        <Link href="/m/approvals?tab=tasks" className="m-tile" data-tone={pending.task ? "warn" : undefined}><span>งานรอตรวจ</span><strong>{pending.task}</strong></Link>
      </div>

      {(late.length > 0 || missing.length > 0) && (
        <>
          <div className="m-section"><span>ควรติดตาม</span></div>
          <div className="m-list">
            {[...late, ...missing].slice(0, 6).map((r) => (
              <Link key={r.employee._id} href={`/m/employees/${r.employee._id}`} className="m-row">
                <StaffAvatar e={r.employee} />
                <div className="m-grow"><div className="m-name">{fullName(r.employee)}</div><div className="m-meta">{r.branch?.name} · {r.checkIn ? `เข้า ${r.checkIn}` : "ยังไม่สแกน"}</div></div>
                {r.status === "late" ? <StatusBadge status="late" /> : <Badge color="red" variant="soft">ยังไม่สแกน</Badge>}
              </Link>
            ))}
          </div>
        </>
      )}

      {news.length > 0 && (
        <>
          <div className="m-section"><span>ข่าวสารล่าสุด</span><Link href="/m/announcements">จัดการ</Link></div>
          <div className="m-list">
            {news.map((a) => <div key={a._id} className="m-card"><strong>{a.title}</strong><span className="m-meta" style={{ whiteSpace: "pre-wrap" }}>{a.body.slice(0, 120)}</span></div>)}
          </div>
        </>
      )}
    </main>
  );
}
