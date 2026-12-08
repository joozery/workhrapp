"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Home, CalendarClock, ClipboardList, FileText, User, LayoutDashboard, CheckCheck, Users, Menu,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";

type NavTab = {
  href: string;
  label: string;
  icon: LucideIcon;
  primary?: boolean;
};

const TABS = {
  employee: [
    { href: "/home", label: "หน้าหลัก", icon: Home },
    { href: "/requests", label: "ลา/เบิก", icon: ClipboardList },
    { href: "/attendance", label: "เวลางาน", icon: CalendarClock, primary: true },
    { href: "/documents", label: "เอกสาร", icon: FileText },
    { href: "/profile", label: "ข้อมูลฉัน", icon: User },
  ],
  manager: [
    { href: "/m", label: "ภาพรวม", icon: LayoutDashboard },
    { href: "/m/attendance", label: "ลงเวลา", icon: CalendarClock },
    { href: "/m/approvals", label: "อนุมัติ", icon: CheckCheck, primary: true },
    { href: "/m/employees", label: "พนักงาน", icon: Users },
    { href: "/m/more", label: "เพิ่มเติม", icon: Menu },
  ],
} as const satisfies Record<string, readonly NavTab[]>;

export function BottomNav({ app }: { app: keyof typeof TABS }) {
  const pathname = usePathname();
  const tabs: readonly NavTab[] = TABS[app];
  const root = tabs[0].href;
  return (
    <nav
      className="app-nav no-print"
      data-app="employee"
      aria-label="เมนูหลัก"
      style={{ borderColor: "var(--gray-5)", paddingBottom: "env(safe-area-inset-bottom)" }}
    >
      <ul className="grid" style={{ gridTemplateColumns: `repeat(${tabs.length}, 1fr)` }}>
        {tabs.map(({ href, label, icon: Icon, primary }) => {
          const active = href === root ? pathname === root : pathname === href || pathname.startsWith(`${href}/`);
          return (
            <li key={href}>
              <Link
                href={href}
                className="app-nav-link"
                aria-current={active ? "page" : undefined}
                data-primary={primary ? "true" : undefined}
              >
                <span className="app-nav-icon">
                  <Icon size={primary ? 24 : 21} strokeWidth={active || primary ? 2.2 : 1.8} aria-hidden="true" />
                </span>
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
