import Link from "next/link";
import { CalendarDays, ClipboardList, FileText, CalendarClock, ListChecks } from "lucide-react";

const shortcuts = [
  { href: "/attendance", label: "เวลาเข้างาน", icon: CalendarClock, color: "purple" },
  { href: "/requests", label: "ลา / เบิก", icon: ClipboardList, color: "orange" },
  { href: "/documents", label: "เอกสาร", icon: FileText, color: "green" },
  { href: "/tasks", label: "งานของฉัน", icon: ListChecks, color: "blue" },
  { href: "/calendar", label: "ปฏิทิน", icon: CalendarDays, color: "red" },
];

export function EmployeeShortcuts() {
  return (
    <nav aria-label="ทางลัดพนักงาน" className="employee-shortcuts">
      <ul>
        {shortcuts.map(({ href, label, icon: Icon, color }) => (
          <li key={href}>
            <Link href={href}>
              <span className="employee-shortcut-icon" data-color={color}>
                <Icon size={23} aria-hidden="true" />
              </span>
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
