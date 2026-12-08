import { CalendarView } from "@/components/employee-calendar/calendar-view";
import { PageHeader } from "@/components/page-header";
import { addDays, todayBangkok } from "@/lib/attendance";
import { requireEmployee } from "@/lib/current-employee";
import { attendanceFor } from "@/lib/employee-data";
import { thaiDate, thaiMonth } from "@/lib/format";
import { collections } from "@/lib/mongodb";

export const metadata = { title: "ปฏิทิน | Work HR" };

const shiftMonth = (ym: string, n: number) => {
  const [y, m] = ym.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + n, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
};

// Per-employee data: always rendered per request, so don't require an instant (prerendered) navigation shell.
export const instant = false;

export default async function CalendarPage({ searchParams }: PageProps<"/calendar">) {
  const employee = await requireEmployee();
  const sp = await searchParams;
  const today = todayBangkok();
  const thisMonth = today.slice(0, 7);
  const raw = typeof sp.m === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(sp.m) ? sp.m : thisMonth;
  // Keep within a sensible window around today so nobody pages into the void.
  const month = raw < shiftMonth(thisMonth, -12) ? shiftMonth(thisMonth, -12) : raw > shiftMonth(thisMonth, 12) ? shiftMonth(thisMonth, 12) : raw;
  const first = `${month}-01`, last = `${month}-31`;

  const { holidays, leaves, tasks } = await collections();
  const [records, holidayRows, leaveRows, taskRows, upcoming] = await Promise.all([
    attendanceFor(employee, month),
    holidays.find({ _id: { $gte: first, $lte: last } }).sort({ _id: 1 }).toArray(),
    leaves.find({ employee: employee._id, status: { $in: ["approved", "pending"] }, startDate: { $lte: last }, endDate: { $gte: first } }).toArray(),
    tasks.find({ employee: employee._id, dueDate: { $gte: first, $lte: last } }, { projection: { title: 1, dueDate: 1, status: 1 } }).toArray(),
    holidays.find({ _id: { $gte: today, $lte: addDays(today, 180) } }).sort({ _id: 1 }).limit(5).toArray(),
  ]);

  return (
    <>
      <PageHeader title="ปฏิทิน" subtitle="วันหยุดบริษัท วันลา และเวลาทำงานของคุณ" />
      <CalendarView
        month={month} today={today} dayOff={employee.dayOff} startDate={employee.startDate} title={thaiMonth(month)}
        holidays={holidayRows.map((h) => ({ date: h._id, name: h.name }))}
        leaves={leaveRows.map((l) => ({ start: l.startDate, end: l.endDate, type: l.type, status: l.status === "pending" ? "pending" : "approved" }))}
        records={records.map((r) => ({ date: r.date, status: r.status, checkIn: r.checkIn, checkOut: r.checkOut, lateMinutes: r.lateMinutes }))}
        tasks={taskRows.map((t) => ({ date: t.dueDate, title: t.title, status: t.status }))}
        prevHref={month > shiftMonth(thisMonth, -12) ? `/calendar?m=${shiftMonth(month, -1)}` : null}
        nextHref={month < shiftMonth(thisMonth, 12) ? `/calendar?m=${shiftMonth(month, 1)}` : null}
        todayHref={month !== thisMonth ? "/calendar" : null}
      />
      <section className="cal-upcoming" style={{ padding: "0 16px 16px" }} aria-label="วันหยุดบริษัทที่กำลังจะถึง">
        <h3 style={{ padding: "0 4px 8px", fontSize: 15, fontWeight: 800 }}>วันหยุดบริษัทที่กำลังจะถึง</h3>
        {upcoming.length === 0 ? <p style={{ color: "#8a8a85", fontSize: 13 }}>ยังไม่มีวันหยุดที่ประกาศไว้</p> : (
          <ul style={{ display: "grid", gap: 8, margin: 0, padding: 0, listStyle: "none" }}>
            {upcoming.map((h) => {
              const d = new Date(`${h._id}T00:00:00Z`);
              const diff = Math.round((d.getTime() - new Date(`${today}T00:00:00Z`).getTime()) / 86400000);
              return (
                <li key={h._id} className="cal-hol">
                  <div className="date"><div><b>{d.getUTCDate()}</b><span>{new Intl.DateTimeFormat("th-TH", { month: "short", timeZone: "UTC" }).format(d)}</span></div></div>
                  <div><strong>{h.name}</strong><small>{thaiDate(h._id)} · {diff === 0 ? "วันนี้" : `อีก ${diff} วัน`}</small></div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </>
  );
}
