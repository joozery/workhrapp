import { BottomNav } from "@/components/bottom-nav";
import { EmployeeHeader } from "@/components/employee-home/employee-header";
import { EmployeeActivityProvider } from "@/components/employee-attendance/activity-provider";
import "./employee-app.css";

export default function EmployeeLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="employee-app">
      <EmployeeActivityProvider>
        <EmployeeHeader />
        {children}
        <BottomNav app="employee" />
      </EmployeeActivityProvider>
    </div>
  );
}
