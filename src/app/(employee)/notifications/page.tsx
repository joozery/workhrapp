import { EmployeeNotifications } from "@/components/employee-attendance/employee-notifications";
import { PageHeader } from "@/components/page-header";

export const metadata = { title: "การแจ้งเตือน | Work HR" };

// Per-employee data: always rendered per request, so don't require an instant (prerendered) navigation shell.
export const instant = false;

export default function NotificationsPage() {
  return (
    <main>
      <PageHeader title="การแจ้งเตือน" />
      <EmployeeNotifications />
    </main>
  );
}
