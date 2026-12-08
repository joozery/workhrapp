import { PushRegistration } from "@/components/push-registration";
import { BottomNav } from "@/components/bottom-nav";
import { EmployeeHeader } from "@/components/employee-home/employee-header";
import { EmployeeActivityProvider } from "@/components/employee-attendance/activity-provider";
import { requireEmployee } from "@/lib/current-employee";
import "./employee-app.css";

export default async function EmployeeLayout({ children }: LayoutProps<"/">) {
  await requireEmployee();
  return (
    <div className="employee-app">
      <EmployeeActivityProvider>
        <PushRegistration />
        <EmployeeHeader />
        {children}
        <BottomNav app="employee" />
      </EmployeeActivityProvider>
    </div>
  );
}
