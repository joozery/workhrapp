import Link from "next/link";
import { Badge } from "@radix-ui/themes";
import { DatePick } from "@/components/date-pick";
import { StaffAvatar } from "@/components/staff-avatar";
import { StatusBadge } from "@/components/status-badge";
import { requireManager } from "@/lib/current-manager";
import { thaiDate } from "@/lib/format";
import { addDays, dayBoard, fullName, todayBangkok } from "@/lib/manager-data";

export const metadata = { title: "ลงเวลา | Work HR" };
export const instant = false;

const FILTERS = [["all", "ทั้งหมด"], ["present", "ตรงเวลา"], ["late", "มาสาย"], ["absent", "ไม่พบการสแกน"], ["leave", "ลา"], ["off", "วันหยุด"]] as const;

export default async function ManagerAttendance({ searchParams }: { searchParams: Promise<{ date?: string; filter?: string }> }) {
  await requireManager();
  const sp = await searchParams;
  const today = todayBangkok();
  const date = sp.date && /^\d{4}-\d{2}-\d{2}$/.test(sp.date) && sp.date <= today ? sp.date : today;
  const filter = FILTERS.some(([k]) => k === sp.filter) ? sp.filter! : "all";
  const { rows, holiday } = await dayBoard(date);
  const count = (k: string) => (k === "all" ? rows.length : rows.filter((r) => r.status === k).length);
  const shown = filter === "all" ? rows : rows.filter((r) => r.status === filter);
  const q = (d: string, f = filter) => `/m/attendance?date=${d}${f !== "all" ? `&filter=${f}` : ""}`;

  return (
    <main className="m-page">
      <div><h1 className="m-title">การลงเวลา</h1><p className="m-sub">{thaiDate(date)}{date === today ? " · วันนี้" : ""}{holiday ? ` · ${holiday}` : ""}</p></div>
      <div className="m-datebar">
        <Link href={q(addDays(date, -1))} aria-label="วันก่อนหน้า">‹</Link>
        <DatePick date={date} max={today} filter={filter} />
        {date < today ? <Link href={q(addDays(date, 1))} aria-label="วันถัดไป">›</Link> : <span style={{ width: 40 }} />}
      </div>
      <div className="m-chips">
        {FILTERS.map(([k, label]) => <Link key={k} href={q(date, k)} className="m-chip" aria-current={filter === k}>{label}<em>{count(k)}</em></Link>)}
      </div>
      <div className="m-list">
        {shown.length === 0 && <p className="m-empty">ไม่มีรายการ</p>}
        {shown.map((r) => (
          <Link key={r.employee._id} href={`/m/employees/${r.employee._id}`} className="m-row">
            <StaffAvatar e={r.employee} />
            <div className="m-grow">
              <div className="m-name">{fullName(r.employee)}</div>
              <div className="m-meta">{r.branch?.name} · {r.checkIn ? `${r.checkIn} – ${r.checkOut ?? "ยังไม่ออกงาน"}` : "—"}{r.lateMinutes ? ` · สาย ${r.lateMinutes} น.` : ""}</div>
            </div>
            {r.status === "absent" && date === today ? <Badge color="gray" variant="soft">ยังไม่สแกน</Badge> : <StatusBadge status={r.status} />}
          </Link>
        ))}
      </div>
    </main>
  );
}
