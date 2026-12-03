import { EmployeeShortcuts } from "@/components/employee-home/employee-shortcuts";
import { EmployeeGreeting } from "@/components/employee-home/employee-greeting";
import { TodayAttendanceCard } from "@/components/employee-home/today-attendance-card";
import { MonthlyAttendanceSummary } from "@/components/employee-home/monthly-attendance-summary";
import { PayrollSummaryCard } from "@/components/employee-home/payroll-summary-card";
import { CURRENT_EMPLOYEE_ID, getBranch, getEmployee, SHIFT, TODAY } from "@/lib/mock";
import { computePayslip } from "@/lib/payroll";

const LAST_MONTH = "2026-11";

export default function HomePage() {
  const employee = getEmployee(CURRENT_EMPLOYEE_ID);
  const branch = getBranch(employee.branchId);
  const slip = computePayslip(employee.id, LAST_MONTH);

  return (
    <main className="employee-home">
      <EmployeeGreeting
        date={TODAY}
        firstName={employee.firstName}
        position={employee.position}
        branchName={branch.name}
      />
      <TodayAttendanceCard shift={SHIFT} />
      <EmployeeShortcuts />
      <MonthlyAttendanceSummary month={LAST_MONTH} attendance={slip.attendance} />
      <PayrollSummaryCard month={LAST_MONTH} slip={slip} />
    </main>
  );
}
