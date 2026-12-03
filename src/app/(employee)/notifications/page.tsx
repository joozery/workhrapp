import { EmployeeNotifications } from "@/components/employee-attendance/employee-notifications";
import { PageHeader } from "@/components/page-header";

export const metadata = { title: "การแจ้งเตือน | Work HR" };

export default function NotificationsPage() {
  return (
    <main>
      <PageHeader title="การแจ้งเตือน" />
      <EmployeeNotifications />
    </main>
  );
}
