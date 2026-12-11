import Link from "next/link";
import { notFound } from "next/navigation";
import { StaffAvatar } from "@/components/staff-avatar";
import { StatusBadge } from "@/components/status-badge";
import { canSeePay, requireManager } from "@/lib/current-manager";
import { monthRecords, summarize, todayBangkok } from "@/lib/attendance";
import { baht, thaiDate, thaiShortDate } from "@/lib/format";
import { fullName, SAFE } from "@/lib/manager-data";
import { collections } from "@/lib/mongodb";
import { tenure, tenureText } from "@/lib/tenure";

export const instant = false;

export default async function EmployeeDetail({ params }: { params: Promise<{ id: string }> }) {
  const me = await requireManager();
  const { id } = await params;
  const { employees, branches, punches, leaves, holidays, tasks, settings } = await collections();
  const e = await employees.findOne({ _id: id }, { projection: SAFE });
  if (!e) notFound();
  const today = todayBangkok();
  const ym = today.slice(0, 7);
  const [branch, punchRows, leaveRows, holidayRows, work, taskRows, yearLeaves, seesPay] = await Promise.all([
    branches.findOne({ _id: e.branchId }),
    punches.find({ employee: id, date: { $gte: `${ym}-01`, $lte: `${ym}-31` } }).toArray(),
    leaves.find({ employee: id, status: "approved", startDate: { $lte: `${ym}-31` }, endDate: { $gte: `${ym}-01` } }).toArray(),
    holidays.find({ _id: { $gte: `${ym}-01`, $lte: `${ym}-31` } }).toArray(),
    settings.findOne({ _id: "work" }),
    tasks.find({ employee: id, status: { $ne: "done" } }).sort({ dueDate: 1 }).limit(5).toArray(),
    leaves.find({ employee: id, status: "approved", startDate: { $gte: `${today.slice(0, 4)}-01-01` } }).toArray(),
    canSeePay(me.role),
  ]);
  const shiftStart = e.shiftStart ?? (typeof work?.shiftStart === "string" ? work.shiftStart : "08:30");
  const records = monthRecords(e, ym, today, punchRows, leaveRows, new Set(holidayRows.map((h) => h._id)), shiftStart);
  const s = summarize(records);
  const used = (t: string) => yearLeaves.filter((l) => l.type === t).reduce((sum, l) => sum + l.days, 0);

  return (
    <main className="m-page">
      <div className="m-head"><Link href="/m/employees" className="m-back">‹ พนักงานทั้งหมด</Link><Link href={`/m/employees/${id}/edit`} className="m-fab-link">แก้ไข</Link></div>
      <div className="m-hero">
        <StaffAvatar e={e} />
        <div className="m-grow"><div className="m-name" style={{ fontSize: 18 }}>{fullName(e)}</div><div className="m-meta">{e.code} · {e.position}</div><div className="m-meta">{branch?.name}{e.active ? "" : " · ลาออกแล้ว"}</div></div>
      </div>

      <div className="m-tiles">
        <div className="m-tile" data-tone="good"><span>มาทำงานเดือนนี้</span><strong>{s.worked}</strong><small>วัน</small></div>
        <div className="m-tile" data-tone={s.late ? "warn" : undefined}><span>มาสาย</span><strong>{s.late}</strong><small>{s.lateMinutes} นาทีรวม</small></div>
        <div className="m-tile"><span>ลา</span><strong>{s.leave}</strong><small>วัน</small></div>
        <div className="m-tile" data-tone={s.absent ? "bad" : undefined}><span>ขาดงาน</span><strong>{s.absent}</strong><small>วัน</small></div>
      </div>

      <div className="m-card">
        <strong>ข้อมูลทั่วไป</strong>
        <dl className="m-kv">
          <dt>เริ่มงาน</dt><dd>{thaiDate(e.startDate)}</dd>
          <dt>อายุงาน</dt><dd>{tenureText(tenure(e.startDate, today))}</dd>
          <dt>โทรศัพท์</dt><dd>{e.phone ? <a href={`tel:${e.phone}`}>{e.phone}</a> : "—"}</dd>
          <dt>เวลาทำงาน</dt><dd>{shiftStart} – {e.shiftEnd ?? (typeof work?.shiftEnd === "string" ? work.shiftEnd : "17:30")}</dd>
          {seesPay && <><dt>เงินเดือน</dt><dd>฿{baht(e.salary)}</dd><dt>ค่าตำแหน่ง</dt><dd>฿{baht(e.positionAllowance)}</dd><dt>เบี้ยขยัน</dt><dd>฿{baht(e.diligenceAllowance ?? 0)}</dd></>}
        </dl>
      </div>

      <div className="m-card">
        <strong>วันลาที่ใช้ไปปีนี้</strong>
        <dl className="m-kv"><dt>ลาพักร้อน</dt><dd>{used("annual")} วัน</dd><dt>ลาป่วย</dt><dd>{used("sick")} วัน</dd><dt>ลากิจ</dt><dd>{used("personal")} วัน</dd><dt>ลาอื่นๆ</dt><dd>{used("other")} วัน</dd></dl>
      </div>

      {taskRows.length > 0 && (
        <div className="m-card"><strong>งานที่ค้าง</strong>{taskRows.map((t) => <div key={t._id} className="m-meta">• {t.title} (กำหนด {thaiDate(t.dueDate)})</div>)}</div>
      )}

      <div className="m-section"><span>ประวัติเดือนนี้</span></div>
      <div className="m-list">
        {records.length === 0 && <p className="m-empty">ยังไม่มีประวัติ</p>}
        {records.toReversed().slice(0, 14).map((d) => (
          <div key={d.date} className="m-row">
            <div className="m-grow"><div className="m-name">{thaiShortDate(d.date)}</div><div className="m-meta">{d.checkIn ? `${d.checkIn} – ${d.checkOut ?? "ยังไม่ออกงาน"}` : "—"}{d.lateMinutes ? ` · สาย ${d.lateMinutes} น.` : ""}</div></div>
            <StatusBadge status={d.status} />
          </div>
        ))}
      </div>
    </main>
  );
}
