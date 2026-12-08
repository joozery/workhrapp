"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import "./calendar.css";

export type CalDay = { status?: "present" | "late" | "absent" | "leave" | "off"; checkIn?: string; checkOut?: string; lateMinutes: number };
export type CalProps = {
  month: string; today: string; dayOff: number; startDate: string;
  holidays: { date: string; name: string }[];
  leaves: { start: string; end: string; type: string; status: "approved" | "pending" }[];
  records: ({ date: string } & CalDay)[];
  tasks: { date: string; title: string; status: string }[];
  prevHref: string | null; nextHref: string | null; todayHref: string | null; title: string;
};

const WEEK = ["อา", "จ", "อ", "พ", "พฤ", "ศ", "ส"];
const LEAVE_LABEL: Record<string, string> = { annual: "ลาพักร้อน", sick: "ลาป่วย", personal: "ลากิจ", other: "ลาอื่นๆ" };
const STATUS_LABEL: Record<string, string> = { present: "มาตรงเวลา", late: "มาสาย", absent: "ขาดงาน", leave: "ลา", off: "วันหยุด" };
const TASK_LABEL: Record<string, string> = { todo: "รอเริ่ม", doing: "กำลังทำ", submitted: "ส่งแล้ว รอตรวจ", done: "เสร็จแล้ว" };
const weekday = (d: string) => new Date(`${d}T00:00:00Z`).getUTCDay();
const dayLabel = (d: string) => new Intl.DateTimeFormat("th-TH", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${d}T00:00:00Z`));

export function CalendarView(p: CalProps) {
  const holiday = useMemo(() => new Map(p.holidays.map((h) => [h.date, h.name])), [p.holidays]);
  const record = useMemo(() => new Map(p.records.map((r) => [r.date, r])), [p.records]);
  const [y, m] = p.month.split("-").map(Number);
  const daysInMonth = new Date(y, m, 0).getDate();
  const lead = weekday(`${p.month}-01`);
  const dates = Array.from({ length: daysInMonth }, (_, i) => `${p.month}-${String(i + 1).padStart(2, "0")}`);
  const [selected, setSelected] = useState(p.today.startsWith(p.month) ? p.today : `${p.month}-01`);

  const leaveOn = (d: string) => p.leaves.find((l) => l.start <= d && l.end >= d);
  const tasksOn = (d: string) => p.tasks.filter((t) => t.date === d);
  const detail = (d: string) => {
    const items: { color: string; title: string; sub?: string }[] = [];
    const h = holiday.get(d);
    if (h) items.push({ color: "#f2c230", title: h, sub: "วันหยุดบริษัท" });
    else if (weekday(d) === p.dayOff) items.push({ color: "#b8b8b2", title: "วันหยุดประจำสัปดาห์" });
    const l = leaveOn(d);
    if (l) items.push({ color: "#5b8bd6", title: LEAVE_LABEL[l.type] ?? "ลา", sub: l.status === "pending" ? "รออนุมัติ" : "อนุมัติแล้ว" });
    const r = record.get(d);
    if (r?.checkIn) items.push({ color: r.status === "late" ? "#f2a516" : "#22a35a", title: `${STATUS_LABEL[r.status ?? "present"]} · เข้า ${r.checkIn}${r.checkOut ? ` ออก ${r.checkOut}` : ""}`, sub: r.lateMinutes ? `สาย ${r.lateMinutes} นาที` : undefined });
    else if (r?.status === "absent") items.push({ color: "#e5483d", title: "ขาดงาน / ไม่พบการลงเวลา" });
    for (const t of tasksOn(d)) items.push({ color: "#7a5cd6", title: `ส่งงาน: ${t.title}`, sub: TASK_LABEL[t.status] ?? t.status });
    return items;
  };

  const cells: React.ReactNode[] = [];
  for (let i = 0; i < lead; i++) cells.push(<span key={`b${i}`} />);
  for (const d of dates) {
    const wd = weekday(d);
    const l = leaveOn(d);
    const isHoliday = holiday.has(d);
    const r = record.get(d);
    const off = wd === p.dayOff || isHoliday;
    const dots: string[] = [];
    if (r?.status === "present" || r?.status === "late" || r?.status === "absent") dots.push(r.status);
    if (tasksOn(d).length) dots.push("task");
    cells.push(
      <button
        key={d} type="button" className="cal-cell" onClick={() => setSelected(d)}
        data-today={d === p.today} data-selected={d === selected} data-holiday={isHoliday} data-off={off}
        data-weekend={wd === 0 || wd === 6} data-leave={l?.status} data-out={d < p.startDate}
        aria-label={`${dayLabel(d)}${isHoliday ? ` วันหยุด ${holiday.get(d)}` : ""}`} aria-pressed={d === selected}
      >
        <span className="n">{Number(d.slice(8))}</span>
        <span className="cal-dots">{dots.map((k) => <i key={k} className="cal-dot" data-k={k} />)}</span>
      </button>,
    );
  }

  const items = detail(selected);
  return (
    <div className="cal">
      <div className="cal-nav">
        {p.prevHref ? <Link href={p.prevHref} aria-label="เดือนก่อน" prefetch={false}><ChevronLeft size={20} /></Link> : <span className="off"><ChevronLeft size={20} /></span>}
        <h2>{p.title}</h2>
        {p.nextHref ? <Link href={p.nextHref} aria-label="เดือนถัดไป" prefetch={false}><ChevronRight size={20} /></Link> : <span className="off"><ChevronRight size={20} /></span>}
      </div>
      {p.todayHref && <Link className="cal-today-link" href={p.todayHref} prefetch={false}>กลับไปวันนี้</Link>}

      <div className="cal-card">
        <div className="cal-week" aria-hidden="true">{WEEK.map((w) => <span key={w}>{w}</span>)}</div>
        <div className="cal-grid">{cells}</div>
      </div>

      <ul className="cal-legend" aria-label="คำอธิบายสัญลักษณ์">
        <li><i className="cal-swatch" style={{ background: "#ffe9a8" }} />วันหยุดบริษัท</li>
        <li><i className="cal-swatch" style={{ background: "#f0f0ec" }} />วันหยุดประจำสัปดาห์</li>
        <li><i className="cal-swatch" style={{ background: "#dbe9ff" }} />ลา (ประ = รออนุมัติ)</li>
        <li><i className="cal-dot" data-k="present" />ตรงเวลา</li>
        <li><i className="cal-dot" data-k="late" />สาย</li>
        <li><i className="cal-dot" data-k="absent" />ขาด</li>
        <li><i className="cal-dot" data-k="task" />งานครบกำหนด</li>
      </ul>

      <section className="cal-detail" aria-live="polite">
        <h3>{dayLabel(selected)}</h3>
        {items.length === 0 ? <p className="cal-empty">ไม่มีรายการในวันนี้</p> : (
          <ul>{items.map((it, i) => <li key={i} className="cal-item"><span className="cal-tag" style={{ background: it.color }} /><div><b>{it.title}</b>{it.sub && <small>{it.sub}</small>}</div></li>)}</ul>
        )}
      </section>
    </div>
  );
}
