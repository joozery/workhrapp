"use client";

import { useRouter } from "next/navigation";

export function DatePick({ date, max, filter }: { date: string; max: string; filter: string }) {
  const router = useRouter();
  return (
    <label style={{ flex: 1 }}>
      <input type="date" value={date} max={max} aria-label="เลือกวันที่" onChange={(e) => e.target.value && router.push(`/m/attendance?date=${e.target.value}${filter !== "all" ? `&filter=${filter}` : ""}`)} />
    </label>
  );
}
