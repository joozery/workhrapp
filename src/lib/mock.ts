// Mock data until the backend exists. Every number here is made up.

export const TODAY = "2026-12-03";
export const NOW_TIME = "09:10";
export const CURRENT_EMPLOYEE_ID = "e1";
export const DEMO_EMPLOYEE_PASSWORD = "demo1234";
export const SHIFT = { start: "08:30", end: "17:30" };

/** Months that already have a closed payroll (slips can be opened directly). */
export const PAYROLL_MONTHS = ["2026-11", "2026-10", "2026-09", "2026-08", "2026-07", "2026-06"];

export const company = {
  name: "บริษัท ตัวอย่าง จำกัด",
  address: "99/9 ถนนตัวอย่าง แขวงตัวอย่าง เขตตัวอย่าง กรุงเทพฯ 10000",
  taxId: "0-0000-00000-00-0",
  signerName: "นายเจ้าของ ตัวอย่าง",
  signerTitle: "กรรมการผู้จัดการ",
};

export const payrollSettings = {
  /** Social security: 5% of wage, wage base clamped (2026 ceiling 17,500 → max 875/month). */
  sso: { rate: 0.05, minBase: 1650, maxBase: 17500 },
  /** Unpaid absence: deduct salary / 30 per absent day. */
  deductAbsentDays: true,
};

export type Branch = { id: string; name: string; commissionRate: number };
export const branches: Branch[] = [
  { id: "b1", name: "สาขา 1 ลาดพร้าว", commissionRate: 0.02 },
  { id: "b2", name: "สาขา 2 บางนา", commissionRate: 0.02 },
  { id: "b3", name: "สาขา 3 รังสิต", commissionRate: 0.025 },
];

export type Employee = {
  id: string;
  code: string;
  prefix: "นาย" | "นางสาว" | "นาง";
  firstName: string;
  lastName: string;
  nickname: string;
  avatarSrc?: string;
  position: string;
  branchId: string;
  startDate: string;
  salary: number;
  positionAllowance: number;
  phone: string;
  idCardMasked: string;
  bank: string;
  /** 0 = Sunday … 6 = Saturday */
  dayOff: number;
};

export const employees: Employee[] = [
  { id: "e1", code: "EMP001", prefix: "นาย", firstName: "กิตติกร", lastName: "องกรจิต", nickname: "ชาย", avatarSrc: "/employees/e1-avatar.webp", position: "พนักงานขาย", branchId: "b1", startDate: "2023-04-01", salary: 15000, positionAllowance: 0, phone: "08x-xxx-1001", idCardMasked: "1-xxxx-xxxxx-01-1", bank: "กสิกรไทย xxx-x-x1001-x", dayOff: 1 },
  { id: "e2", code: "EMP002", prefix: "นางสาว", firstName: "สุดารัตน์", lastName: "แสงทอง", nickname: "ดา", position: "หัวหน้าสาขา", branchId: "b1", startDate: "2021-08-16", salary: 20000, positionAllowance: 3000, phone: "08x-xxx-1002", idCardMasked: "1-xxxx-xxxxx-02-2", bank: "ไทยพาณิชย์ xxx-x-x1002-x", dayOff: 3 },
  { id: "e3", code: "EMP003", prefix: "นาย", firstName: "ธนพล", lastName: "ศรีสุข", nickname: "ต้น", position: "พนักงานขาย", branchId: "b2", startDate: "2024-02-01", salary: 14000, positionAllowance: 0, phone: "08x-xxx-1003", idCardMasked: "1-xxxx-xxxxx-03-3", bank: "กรุงเทพ xxx-x-x1003-x", dayOff: 2 },
  { id: "e4", code: "EMP004", prefix: "นาง", firstName: "กมลวรรณ", lastName: "มีสุข", nickname: "แก้ม", position: "หัวหน้าสาขา", branchId: "b2", startDate: "2020-11-01", salary: 22000, positionAllowance: 3000, phone: "08x-xxx-1004", idCardMasked: "1-xxxx-xxxxx-04-4", bank: "กสิกรไทย xxx-x-x1004-x", dayOff: 4 },
  { id: "e5", code: "EMP005", prefix: "นาย", firstName: "วีรยุทธ", lastName: "ทองดี", nickname: "วี", position: "พนักงานขาย", branchId: "b3", startDate: "2025-06-15", salary: 13500, positionAllowance: 0, phone: "08x-xxx-1005", idCardMasked: "1-xxxx-xxxxx-05-5", bank: "กรุงไทย xxx-x-x1005-x", dayOff: 1 },
  { id: "e6", code: "EMP006", prefix: "นางสาว", firstName: "ปิยะนุช", lastName: "รักงาน", nickname: "นุช", position: "หัวหน้าสาขา", branchId: "b3", startDate: "2022-01-10", salary: 19000, positionAllowance: 2500, phone: "08x-xxx-1006", idCardMasked: "1-xxxx-xxxxx-06-6", bank: "ไทยพาณิชย์ xxx-x-x1006-x", dayOff: 5 },
];

export const fullName = (e: Employee) => `${e.prefix}${e.firstName} ${e.lastName}`;
export const getEmployee = (id: string) => employees.find((e) => e.id === id)!;
export const getBranch = (id: string) => branches.find((b) => b.id === id)!;

/** Branch-level error deductions reduce that day's commission pool; employee-level ones reduce that person's commission. */
export type ErrorDeduction = {
  id: string;
  date: string;
  amount: number;
  reason: string;
  target: { type: "branch"; branchId: string } | { type: "employee"; employeeId: string };
};

export const errorDeductions: ErrorDeduction[] = [
  { id: "x1", date: "2026-11-05", amount: 350, reason: "ทอนเงินผิด", target: { type: "employee", employeeId: "e1" } },
  { id: "x2", date: "2026-11-12", amount: 1200, reason: "สินค้าสูญหายจากสต็อก", target: { type: "branch", branchId: "b2" } },
  { id: "x3", date: "2026-11-18", amount: 500, reason: "เปิดบิลผิดราคา", target: { type: "employee", employeeId: "e5" } },
  { id: "x4", date: "2026-11-25", amount: 800, reason: "สินค้าเสียหายระหว่างจัดเรียง", target: { type: "branch", branchId: "b1" } },
];

export type Advance = { id: string; employeeId: string; date: string; amount: number; status: "pending" | "approved" | "rejected"; note?: string };
export const advances: Advance[] = [
  { id: "a1", employeeId: "e1", date: "2026-11-10", amount: 1000, status: "approved" },
  { id: "a2", employeeId: "e1", date: "2026-11-20", amount: 500, status: "approved" },
  { id: "a3", employeeId: "e3", date: "2026-11-15", amount: 2000, status: "approved" },
  { id: "a4", employeeId: "e5", date: "2026-11-08", amount: 1000, status: "approved" },
  { id: "a5", employeeId: "e1", date: "2026-12-02", amount: 800, status: "pending", note: "ค่ารักษาพยาบาล" },
];

export type DocRequest = {
  id: string;
  employeeId: string;
  createdAt: string;
  status: "pending" | "approved" | "rejected";
} & ({ type: "slip"; month: string } | { type: "certificate"; kind: "work" | "salary"; purpose: string });

export const docRequests: DocRequest[] = [
  { id: "r1", employeeId: "e1", type: "certificate", kind: "salary", purpose: "ยื่นกู้ธนาคาร", createdAt: "2026-11-28", status: "approved" },
  { id: "r2", employeeId: "e1", type: "slip", month: "2026-03", createdAt: "2026-12-01", status: "pending" },
  { id: "r3", employeeId: "e3", type: "certificate", kind: "work", purpose: "ยื่นขอวีซ่า", createdAt: "2026-12-02", status: "pending" },
  { id: "r4", employeeId: "e4", type: "slip", month: "2026-05", createdAt: "2026-12-02", status: "pending" },
];

// ---------- deterministic generated data (attendance, daily sales) ----------

function seeded(key: string) {
  let h = 2166136261;
  for (let i = 0; i < key.length; i++) h = Math.imul(h ^ key.charCodeAt(i), 16777619);
  h = Math.imul(h ^ (h >>> 15), 2246822507);
  h = Math.imul(h ^ (h >>> 13), 3266489909);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

const pad = (n: number) => String(n).padStart(2, "0");
const minutesToTime = (m: number) => `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;

export function daysInMonth(ym: string) {
  const [y, m] = ym.split("-").map(Number);
  const count = new Date(y, m, 0).getDate();
  return Array.from({ length: count }, (_, i) => `${ym}-${pad(i + 1)}`);
}

export type AttendanceStatus = "present" | "late" | "absent" | "leave" | "off";
export type AttendanceDay = {
  date: string;
  status: AttendanceStatus;
  checkIn?: string;
  checkOut?: string;
  lateMinutes?: number;
  method?: "fingerprint" | "face" | "app-gps";
};

export function attendanceOn(employeeId: string, date: string): AttendanceDay {
  const emp = getEmployee(employeeId);
  const [y, m, d] = date.split("-").map(Number);
  if (new Date(y, m - 1, d).getDay() === emp.dayOff) return { date, status: "off" };
  const r = seeded(employeeId + date);
  const method = (["fingerprint", "face", "app-gps"] as const)[Math.floor(seeded(date + employeeId) * 3)];
  const start = 8 * 60 + 30;
  if (r < 0.03) return { date, status: "absent" };
  if (r < 0.07) return { date, status: "leave" };
  const out = minutesToTime(17 * 60 + 30 + Math.floor(seeded("o" + employeeId + date) * 40));
  if (r < 0.2) {
    const late = 1 + Math.floor(seeded("l" + employeeId + date) * 25);
    return { date, status: "late", checkIn: minutesToTime(start + late), checkOut: out, lateMinutes: late, method };
  }
  return { date, status: "present", checkIn: minutesToTime(start - 1 - Math.floor(r * 25)), checkOut: out, method };
}

export const monthAttendance = (employeeId: string, ym: string) =>
  daysInMonth(ym).filter((d) => d <= TODAY).map((d) => attendanceOn(employeeId, d));

/** Daily sales per branch (would come from POS or be keyed in by admin). */
export function dailySales(branchId: string, date: string) {
  return Math.round((25000 + seeded("s" + branchId + date) * 35000) / 10) * 10;
}
