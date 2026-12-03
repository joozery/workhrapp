"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LayoutDashboard, Users, Percent, Banknote, Inbox } from "lucide-react";

const ITEMS = [
  { href: "/admin", label: "ภาพรวม", icon: LayoutDashboard },
  { href: "/admin/employees", label: "พนักงาน", icon: Users },
  { href: "/admin/commission", label: "ค่าคอม / หักผิดพลาด", icon: Percent },
  { href: "/admin/payroll", label: "เงินเดือน / สลิป", icon: Banknote },
  { href: "/admin/requests", label: "คำขอเอกสาร", icon: Inbox },
];

export function AdminNav() {
  const pathname = usePathname();
  return (
    <nav className="no-print flex gap-1 overflow-x-auto p-2 md:flex-col md:overflow-visible">
      {ITEMS.map(({ href, label, icon: Icon }) => {
        const active = href === "/admin" ? pathname === href : pathname.startsWith(href);
        return (
          <Link
            key={href}
            href={href}
            className="flex shrink-0 items-center gap-2 rounded-lg px-3 py-2 text-sm"
            style={{
              background: active ? "var(--accent-4)" : undefined,
              color: active ? "var(--accent-12)" : "var(--gray-11)",
              fontWeight: active ? 600 : 400,
            }}
          >
            <Icon size={18} /> {label}
          </Link>
        );
      })}
    </nav>
  );
}
