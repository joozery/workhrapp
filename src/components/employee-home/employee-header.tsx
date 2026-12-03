"use client";

import Link from "next/link";
import { Bell } from "lucide-react";
import { useEmployeeActivity } from "@/components/employee-attendance/activity-provider";
import { WooBrand } from "@/components/woo-brand";

export function EmployeeHeader() {
  const { activity } = useEmployeeActivity();
  const unread = activity?.notices.filter(notice => !notice.read).length ?? 0;

  return (
    <header className="employee-header">
      <Link href="/home" aria-label="หน้าหลัก Work HR">
        <WooBrand inverse logoSrc="/wooyou-header-logo.webp" />
      </Link>
      <Link
        className="employee-header-button"
        href="/notifications"
        aria-label={unread ? `การแจ้งเตือน ${unread} รายการ` : "การแจ้งเตือน"}
      >
        <Bell size={17} aria-hidden="true" />
        {unread > 0 && <span className="employee-header-badge">{unread > 9 ? "9+" : unread}</span>}
      </Link>
    </header>
  );
}
