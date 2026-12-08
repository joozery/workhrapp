"use client";

import Link from "next/link";
import { ArrowRight, Clock3, LogIn, LogOut } from "lucide-react";
import { Badge } from "@radix-ui/themes";
import { useEmployeeActivity } from "@/components/employee-attendance/activity-provider";
import { thaiWorkTime } from "@/lib/format";
import type { SHIFT } from "@/lib/attendance";

type TodayAttendanceCardProps = {
  shift: typeof SHIFT;
};

export function TodayAttendanceCard({ shift }: TodayAttendanceCardProps) {
  const { activity } = useEmployeeActivity();
  const attendance = activity?.punches.find(punch => punch.date === activity.today);
  const status = attendance?.checkOut ? "ออกงานแล้ว" : attendance?.checkIn ? "เข้างานแล้ว" : "ยังไม่ลงเวลา";
  return (
    <section className="employee-attendance" aria-labelledby="today-attendance">
      <div className="employee-attendance-top">
        <div>
          <h2 id="today-attendance"><Clock3 size={19} aria-hidden="true" /> เวลาทำงานวันนี้</h2>
          <p>กะ {shift.start}–{shift.end} น.</p>
        </div>
        <Badge color={attendance ? "green" : "gray"} variant="soft">{status}</Badge>
      </div>
      <dl className="employee-attendance-times">
        <div>
          <dt><LogIn size={16} aria-hidden="true" /> เข้างาน</dt>
          <dd>{attendance ? thaiWorkTime(attendance.checkIn) : "—"}</dd>
        </div>
        <div>
          <dt><LogOut size={16} aria-hidden="true" /> ออกงาน</dt>
          <dd>{attendance?.checkOut ? thaiWorkTime(attendance.checkOut) : "—"}</dd>
        </div>
      </dl>
      <Link className="employee-attendance-link" href="/attendance">
        ลงเวลา / ดูประวัติ <ArrowRight size={18} aria-hidden="true" />
      </Link>
    </section>
  );
}
