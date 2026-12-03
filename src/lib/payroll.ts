import {
  advances as defaultAdvances,
  attendanceOn,
  branches,
  dailySales,
  daysInMonth,
  employees,
  errorDeductions as defaultErrors,
  getEmployee,
  monthAttendance,
  payrollSettings,
  TODAY,
  type Advance,
  type ErrorDeduction,
} from "./mock";

const round2 = (n: number) => Math.round(n * 100) / 100;
const worked = (s: string) => s === "present" || s === "late";

export type BranchDay = {
  date: string;
  sales: number;
  rate: number;
  grossPool: number;
  branchErrors: number;
  netPool: number;
  staff: string[];
  perHead: number;
};

/** Daily commission per branch: sales × rate − branch errors, split equally among staff who worked that day. */
export function branchDaily(
  branchId: string,
  ym: string,
  opts: { errors?: ErrorDeduction[]; sales?: Record<string, number> } = {},
): BranchDay[] {
  const errors = opts.errors ?? defaultErrors;
  const branch = branches.find((b) => b.id === branchId)!;
  const staffIds = employees.filter((e) => e.branchId === branchId).map((e) => e.id);
  return daysInMonth(ym)
    .filter((d) => d <= TODAY)
    .map((date) => {
      const sales = opts.sales?.[`${branchId}|${date}`] ?? dailySales(branchId, date);
      const grossPool = round2(sales * branch.commissionRate);
      const branchErrors = errors
        .filter((x) => x.date === date && x.target.type === "branch" && x.target.branchId === branchId)
        .reduce((s, x) => s + x.amount, 0);
      const netPool = Math.max(0, grossPool - branchErrors);
      const staff = staffIds.filter((id) => worked(attendanceOn(id, date).status));
      return { date, sales, rate: branch.commissionRate, grossPool, branchErrors, netPool, staff, perHead: staff.length ? round2(netPool / staff.length) : 0 };
    });
}

export function attendanceSummary(employeeId: string, ym: string) {
  const days = monthAttendance(employeeId, ym);
  return {
    worked: days.filter((d) => worked(d.status)).length,
    late: days.filter((d) => d.status === "late").length,
    lateMinutes: days.reduce((s, d) => s + (d.lateMinutes ?? 0), 0),
    absent: days.filter((d) => d.status === "absent").length,
    leave: days.filter((d) => d.status === "leave").length,
  };
}

export type Payslip = ReturnType<typeof computePayslip>;

export function computePayslip(
  employeeId: string,
  ym: string,
  opts: { errors?: ErrorDeduction[]; advances?: Advance[]; sales?: Record<string, number> } = {},
) {
  const emp = getEmployee(employeeId);
  const errors = opts.errors ?? defaultErrors;
  const advs = opts.advances ?? defaultAdvances;
  const att = attendanceSummary(employeeId, ym);

  const commissionGross = round2(
    branchDaily(emp.branchId, ym, { errors, sales: opts.sales })
      .filter((d) => d.staff.includes(employeeId))
      .reduce((s, d) => s + d.perHead, 0),
  );
  const myErrors = errors.filter(
    (x) => x.date.startsWith(ym) && x.target.type === "employee" && x.target.employeeId === employeeId,
  );
  const errorTotal = myErrors.reduce((s, x) => s + x.amount, 0);
  const commission = Math.max(0, round2(commissionGross - errorTotal));

  const { rate, minBase, maxBase } = payrollSettings.sso;
  const ssoBase = Math.min(maxBase, Math.max(minBase, emp.salary + emp.positionAllowance));
  const sso = Math.round(ssoBase * rate);

  const absentDeduction = payrollSettings.deductAbsentDays ? round2((emp.salary / 30) * att.absent) : 0;
  const advanceItems = advs.filter((a) => a.employeeId === employeeId && a.status === "approved" && a.date.startsWith(ym));
  const advanceTotal = advanceItems.reduce((s, a) => s + a.amount, 0);

  const earnings = [
    { label: "เงินเดือน", amount: emp.salary },
    { label: "ค่าตำแหน่ง", amount: emp.positionAllowance },
    { label: "ค่าคอมมิชชั่น", amount: commission },
  ];
  const deductions = [
    { label: "ประกันสังคม (5%)", amount: sso },
    { label: "หักเบิกเงินล่วงหน้า", amount: advanceTotal },
    { label: `หักขาดงาน (${att.absent} วัน)`, amount: absentDeduction },
  ];
  const totalEarnings = round2(earnings.reduce((s, x) => s + x.amount, 0));
  const totalDeductions = round2(deductions.reduce((s, x) => s + x.amount, 0));

  return {
    employee: emp,
    month: ym,
    attendance: att,
    commissionGross,
    errorItems: myErrors,
    errorTotal,
    commission,
    sso,
    absentDeduction,
    advanceItems,
    advanceTotal,
    earnings,
    deductions,
    totalEarnings,
    totalDeductions,
    net: round2(totalEarnings - totalDeductions),
  };
}

/** Years / months / days between two ISO dates. */
export function tenure(from: string, to: string) {
  const [y1, m1, d1] = from.split("-").map(Number);
  const [y2, m2, d2] = to.split("-").map(Number);
  let years = y2 - y1;
  let months = m2 - m1;
  let days = d2 - d1;
  if (days < 0) {
    months -= 1;
    days += new Date(y2, m2 - 1, 0).getDate();
  }
  if (months < 0) {
    years -= 1;
    months += 12;
  }
  return { years, months, days };
}

export const tenureText = (t: ReturnType<typeof tenure>) =>
  [t.years && `${t.years} ปี`, t.months && `${t.months} เดือน`, t.days && `${t.days} วัน`].filter(Boolean).join(" ") || "0 วัน";
