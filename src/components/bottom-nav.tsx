"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Home, CalendarClock, ClipboardList, FileText, User, Bell, Store, Users,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";

type NavTab = {
  href: string;
  label: string;
  icon: LucideIcon;
  primary?: boolean;
};

const TABS: Record<"employee" | "owner", readonly NavTab[]> = {
  employee: [
    { href: "/home", label: "หน้าหลัก", icon: Home },
    { href: "/requests", label: "ลา/เบิก", icon: ClipboardList },
    { href: "/attendance", label: "เวลางาน", icon: CalendarClock, primary: true },
    { href: "/documents", label: "เอกสาร", icon: FileText },
    { href: "/profile", label: "ข้อมูลฉัน", icon: User },
  ],
  owner: [
    { href: "/owner", label: "วันนี้", icon: Bell },
    { href: "/owner/branches", label: "สาขา", icon: Store },
    { href: "/owner/staff", label: "พนักงาน", icon: Users },
  ],
};

export function BottomNav({ app }: { app: keyof typeof TABS }) {
  const pathname = usePathname();
  const tabs = TABS[app];
  const root = tabs[0].href;
  return (
    <nav
      className="app-nav no-print"
      data-app={app}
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
