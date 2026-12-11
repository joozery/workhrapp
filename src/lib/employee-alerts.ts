import "server-only";
import { addDays, todayBangkok } from "./attendance";
import { getLeaveQuota, leaveUsed } from "./leave-quota";
import { lateCountFor, lateSettings } from "./manager-payroll";
import { collections } from "./mongodb";
import type { EmployeeNotice } from "./employee-activity-types";

const LEAVE_NAME = { sick: "ลาป่วย", personal: "ลากิจ", other: "ลาอื่นๆ" } as const;

/**
 * Automatic notices computed from the data (nothing is stored): late arrivals this month reaching the threshold HR set
 * (settings "work", lateAlert), and yearly leave allowance almost used up. The id changes with the count, so every new late
 * or lower remaining balance shows as a new unread notice in the bell.
 */
export async function alertNotices(employeeId: string): Promise<Omit<EmployeeNotice, "read">[]> {
  const today = todayBangkok();
  const ym = today.slice(0, 7);
  const { employees, punches } = await collections();
  const emp = await employees.findOne({ _id: employeeId }, { projection: { startDate: 1, shiftStart: 1 } });
  if (!emp) return [];
  const out: Omit<EmployeeNotice, "read">[] = [];

  const cfg = await lateSettings();
  if (cfg.alertAt > 0) {
    const rows = await punches.find({ employee: employeeId, date: { $gte: `${ym}-01`, $lte: addDays(today, 0) } }, { projection: { employee: 1, date: 1, checkIn: 1 } }).toArray();
    const n = lateCountFor(emp, rows, cfg);
    if (n >= cfg.alertAt) {
      const charged = Math.max(0, n - cfg.freeCount);
      const fee = cfg.penalty > 0 ? (charged > 0 ? ` · ค่าปรับสะสม ${(charged * cfg.penalty).toLocaleString("th-TH")} บาท (ครั้งละ ${cfg.penalty.toLocaleString("th-TH")} บาท)` : ` · ปรับตั้งแต่ครั้งที่ ${cfg.freeCount + 1} (ครั้งละ ${cfg.penalty.toLocaleString("th-TH")} บาท)`) : "";
      const last = rows.filter((p) => p.employee === employeeId).map((p) => p.checkIn).sort().at(-1);
      out.push({ id: `late-${ym}-${n}`, title: `เดือนนี้คุณมาสายแล้ว ${n} ครั้ง${fee}`, timestamp: last ?? `${today}T00:00:00`, href: "/attendance" });
    }
  }

  const [quota, used] = await Promise.all([getLeaveQuota(), leaveUsed(employeeId, today.slice(0, 4))]);
  for (const type of Object.keys(LEAVE_NAME) as (keyof typeof LEAVE_NAME)[]) {
    const q = quota[type];
    if (q <= 0 || used[type] === 0) continue; // 0 = unlimited; nothing used yet = nothing to warn about
    const left = Math.max(0, q - used[type]);
    if (left <= 1 || used[type] / q >= 0.8) {
      out.push({ id: `lq-${today.slice(0, 4)}-${type}-${left}`, title: `สิทธิ์${LEAVE_NAME[type]}ปีนี้เหลือ ${left} วัน (ใช้ไป ${used[type]}/${q} วัน)`, timestamp: `${today}T00:00:00`, href: "/requests" });
    }
  }
  return out;
}
