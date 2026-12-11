import "server-only";
import { addDays, todayBangkok, weekday } from "./attendance";
import { collections, type PayrollAdjustmentDoc, type PayslipData } from "./mongodb";
import { SAFE, fullName } from "./manager-data";

/** Same rules as the HR dashboard's lib/payroll.ts. */
export const PAYROLL = { ssoRate: 0.05, ssoMinBase: 1650, ssoMaxBase: 17500, deductAbsentDays: true, daysPerMonth: 30 } as const;
const round2 = (n: number) => Math.round(n * 100) / 100;

export type PayslipInput = { salary: number; allowance: number; commission: number; otherEarnings: number; bonus?: number; diligence?: number; tax?: number; otherDeductions: number; advances: number; absentDays: number };

export function computePayslip(i: PayslipInput): PayslipData {
  const ssoBase = Math.min(PAYROLL.ssoMaxBase, Math.max(PAYROLL.ssoMinBase, i.salary + i.allowance));
  const sso = Math.round(ssoBase * PAYROLL.ssoRate);
  const absentDeduction = PAYROLL.deductAbsentDays ? round2((i.salary / PAYROLL.daysPerMonth) * i.absentDays) : 0;
  const earnings = [
    { label: "เงินเดือน", amount: i.salary }, { label: "ค่าตำแหน่ง", amount: i.allowance }, { label: "ค่าคอมมิชชั่น", amount: i.commission },
    ...((i.diligence ?? 0) > 0 ? [{ label: "เบี้ยขยัน", amount: i.diligence ?? 0 }] : []),
    ...((i.bonus ?? 0) > 0 ? [{ label: "โบนัส", amount: i.bonus ?? 0 }] : []),
    { label: "รายได้อื่นๆ", amount: i.otherEarnings },
  ];
  const deductions = [
    { label: "ประกันสังคม (5%)", amount: sso },
    ...((i.tax ?? 0) > 0 ? [{ label: "ภาษีหัก ณ ที่จ่าย", amount: i.tax ?? 0 }] : []),
    { label: "หักเบิกเงินล่วงหน้า", amount: i.advances },
    { label: `หักขาดงาน (${i.absentDays} วัน)`, amount: absentDeduction },
    { label: "หักอื่นๆ", amount: i.otherDeductions },
  ];
  const totalEarnings = round2(earnings.reduce((s, x) => s + x.amount, 0));
  const totalDeductions = round2(deductions.reduce((s, x) => s + x.amount, 0));
  return { sso, absentDeduction, earnings, deductions, totalEarnings, totalDeductions, net: round2(totalEarnings - totalDeductions) };
}

export type PayrollRow = {
  employeeId: string; code: string; name: string; branch: string; absentDays: number; autoAbsentDays: number; leaveDays: number;
  defaultDiligence?: number; adjustment?: PayrollAdjustmentDoc; slip: PayslipData;
};

const monthEnd = (ym: string) => { const [y, m] = ym.split("-").map(Number); return `${ym}-${String(new Date(Date.UTC(y, m, 0)).getUTCDate()).padStart(2, "0")}`; };

/** Live payroll for a month, or the frozen snapshot when it has been closed. */
export async function getPayroll(ym: string) {
  const { employees, branches, punches, leaves, requests, adjustments, runs, holidays } = await collections();
  const end = monthEnd(ym);
  const run = await runs.findOne({ _id: ym });
  const adjs = await adjustments.find({ month: ym }).toArray();
  const adjBy = new Map(adjs.map((a) => [a.employee, a]));
  if (run) {
    const rows: PayrollRow[] = run.payslips.map((p) => ({ employeeId: p.employee, code: p.code, name: p.name, branch: p.branch, absentDays: p.absentDays, autoAbsentDays: p.absentDays, leaveDays: 0, adjustment: adjBy.get(p.employee), slip: p.slip }));
    return { rows, closed: { at: run.closedAt, by: run.closedBy }, noPunchData: false };
  }
  const today = todayBangkok();
  const [staff, branchList, punchRows, leaveRows, advRows, holRows] = await Promise.all([
    employees.find({ active: true, startDate: { $lte: end } }, { projection: SAFE }).sort({ code: 1 }).toArray(),
    branches.find().toArray(),
    punches.find({ date: { $gte: `${ym}-01`, $lte: end } }, { projection: { employee: 1, date: 1 } }).toArray(),
    leaves.find({ status: "approved", startDate: { $lte: end }, endDate: { $gte: `${ym}-01` } }).toArray(),
    requests.find({ kind: "advance", status: "approved", createdAt: { $gte: `${ym}-01`, $lt: addDays(end, 1) } }, { projection: { employee: 1, amount: 1 } }).toArray(),
    holidays.find({ _id: { $gte: `${ym}-01`, $lte: end } }).toArray(),
  ]);
  const hol = new Set(holRows.map((h) => h._id));
  const noPunchData = punchRows.length === 0;
  const punched = new Set(punchRows.map((p) => `${p.employee}|${p.date}`));
  const rows = staff.map((e): PayrollRow => {
    let autoAbsent = 0, leaveDays = 0;
    const last = end < today ? end : addDays(today, -1);
    for (let d = e.startDate > `${ym}-01` ? e.startDate : `${ym}-01`; d <= last; d = addDays(d, 1)) {
      if (weekday(d) === e.dayOff || hol.has(d) || punched.has(`${e._id}|${d}`)) continue;
      if (leaveRows.some((l) => l.employee === e._id && l.startDate <= d && l.endDate >= d)) leaveDays++; else autoAbsent++;
    }
    if (noPunchData) autoAbsent = 0;
    const adj = adjBy.get(e._id);
    const absentDays = adj?.absentDays ?? autoAbsent;
    const slip = computePayslip({
      salary: e.salary, allowance: e.positionAllowance, commission: adj?.commission ?? 0, otherEarnings: adj?.otherEarnings ?? 0, otherDeductions: adj?.otherDeductions ?? 0,
      bonus: adj?.bonus ?? 0, diligence: adj?.diligence ?? e.diligenceAllowance ?? 0, tax: adj?.tax ?? 0, absentDays,
      advances: advRows.filter((r) => r.employee === e._id).reduce((s, r) => s + (r.amount ?? 0), 0),
    });
    return { employeeId: e._id, code: e.code, name: fullName(e), branch: branchList.find((b) => b._id === e.branchId)?.name ?? "", absentDays, autoAbsentDays: autoAbsent, leaveDays, defaultDiligence: e.diligenceAllowance ?? 0, adjustment: adj, slip };
  });
  return { rows, closed: undefined, noPunchData };
}
