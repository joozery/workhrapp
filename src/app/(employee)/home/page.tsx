import { EmployeeShortcuts } from "@/components/employee-home/employee-shortcuts";
import { EmployeeGreeting } from "@/components/employee-home/employee-greeting";
import { TodayAttendanceCard } from "@/components/employee-home/today-attendance-card";
import { MonthlyAttendanceSummary } from "@/components/employee-home/monthly-attendance-summary";
import { PayrollSummaryCard } from "@/components/employee-home/payroll-summary-card";
import { summarize, todayBangkok } from "@/lib/attendance";
import { collections } from "@/lib/mongodb";
import { PdpaConsent } from "./pdpa";
import { requireEmployee } from "@/lib/current-employee";
import { attendanceFor, closedSlips, currentMonth, shiftFor } from "@/lib/employee-data";

// Per-employee data: always rendered per request, so don't require an instant (prerendered) navigation shell.
export const instant = false;

export default async function HomePage() {
  const employee = await requireEmployee();
  const month = currentMonth();
  const [records, slips, shift] = await Promise.all([attendanceFor(employee, month), closedSlips(employee._id), shiftFor(employee)]);

  const news = await (await collections()).announcements.find({}).sort({ createdAt: -1 }).limit(3).toArray();

  return (
    <main className="employee-home">
      <EmployeeGreeting
        date={todayBangkok()}
        firstName={employee.firstName}
        position={employee.position}
        branchName={employee.branch?.name ?? ""}
      />
      {!employee.pdpaConsent && <PdpaConsent />}
      <TodayAttendanceCard shift={shift} />
      <EmployeeShortcuts />
      {news.length > 0 && (
        <section aria-label="ข่าวสารบริษัท" style={{ margin: "0 16px 12px", display: "grid", gap: 8 }}>
          <strong>ข่าวสารบริษัท</strong>
          {news.map((a) => (
            <article key={a._id} style={{ padding: 12, borderRadius: 12, background: "var(--gray-a3)" }}>
              <div style={{ fontWeight: 600 }}>{a.title}</div>
              <div style={{ fontSize: 14, whiteSpace: "pre-wrap" }}>{a.body}</div>
              <small style={{ opacity: 0.6 }}>{a.createdAt.slice(0, 10)}</small>
            </article>
          ))}
        </section>
      )}
      <MonthlyAttendanceSummary month={month} attendance={summarize(records)} />
      <PayrollSummaryCard latest={slips[0]} />
    </main>
  );
}
