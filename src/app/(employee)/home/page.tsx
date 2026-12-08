import { EmployeeShortcuts } from "@/components/employee-home/employee-shortcuts";
import { EmployeeGreeting } from "@/components/employee-home/employee-greeting";
import { TodayAttendanceCard } from "@/components/employee-home/today-attendance-card";
import { MonthlyAttendanceSummary } from "@/components/employee-home/monthly-attendance-summary";
import { PayrollSummaryCard } from "@/components/employee-home/payroll-summary-card";
import { summarize, todayBangkok } from "@/lib/attendance";
import { requireEmployee } from "@/lib/current-employee";
import { attendanceFor, closedSlips, currentMonth, shiftFor } from "@/lib/employee-data";

export default async function HomePage() {
  const employee = await requireEmployee();
  const month = currentMonth();
  const [records, slips, shift] = await Promise.all([attendanceFor(employee, month), closedSlips(employee._id), shiftFor(employee)]);

  return (
    <main className="employee-home">
      <EmployeeGreeting
        date={todayBangkok()}
        firstName={employee.firstName}
        position={employee.position}
        branchName={employee.branch?.name ?? ""}
      />
      <TodayAttendanceCard shift={shift} />
      <EmployeeShortcuts />
      <MonthlyAttendanceSummary month={month} attendance={summarize(records)} />
      <PayrollSummaryCard latest={slips[0]} />
    </main>
  );
}
