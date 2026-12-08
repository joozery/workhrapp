import { Badge } from "@radix-ui/themes";
import type { AttendanceStatus } from "@/lib/attendance";

const MAP: Record<AttendanceStatus, { label: string; color: "green" | "amber" | "red" | "blue" | "gray" }> = {
  present: { label: "ตรงเวลา", color: "green" },
  late: { label: "มาสาย", color: "amber" },
  absent: { label: "ขาดงาน", color: "red" },
  leave: { label: "ลา", color: "blue" },
  off: { label: "วันหยุด", color: "gray" },
};

export function StatusBadge({ status }: { status: AttendanceStatus }) {
  const s = MAP[status];
  return <Badge color={s.color} variant="soft">{s.label}</Badge>;
}

const REQ = {
  pending: { label: "รออนุมัติ", color: "amber" },
  approved: { label: "อนุมัติแล้ว", color: "green" },
  rejected: { label: "ไม่อนุมัติ", color: "red" },
} as const;

export function RequestBadge({ status }: { status: keyof typeof REQ }) {
  return <Badge color={REQ[status].color} variant="soft">{REQ[status].label}</Badge>;
}
