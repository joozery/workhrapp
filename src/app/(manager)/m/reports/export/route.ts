import { monthRecords, summarize, todayBangkok } from "@/lib/attendance";
import { managerAudit } from "@/lib/audit";
import { apiManager } from "@/lib/api-auth";
import { canSeePay, getCurrentManager } from "@/lib/current-manager";
import { type NextRequest } from "next/server";
import { thaiWorkTime } from "@/lib/format";
import { collections } from "@/lib/mongodb";
import { SAFE, fullName } from "@/lib/manager-data";
import { xlsxWorkbookResponse, type Sheet } from "@/lib/xlsx";

const LEAVE = { annual: "ลาพักร้อน", sick: "ลาป่วย", personal: "ลากิจ", other: "ลาอื่นๆ" } as const;
const STATUS = { pending: "รออนุมัติ", approved: "อนุมัติแล้ว", rejected: "ไม่อนุมัติ" } as const;
const KIND = { advance: "เบิกเงินล่วงหน้า", slip: "สลิปย้อนหลัง", certificate: "หนังสือรับรอง", punch: "ขอแก้เวลา" } as const;
const lastDay = (ym: string) => `${ym}-${String(new Date(Number(ym.slice(0, 4)), Number(ym.slice(5, 7)), 0).getDate()).padStart(2, "0")}`;

/** Monthly Excel report for HR / executives: ?month=YYYY-MM[&type=all|attendance|daily|leave|requests|payroll]. */
export async function GET(request: NextRequest) {
  // Web: manager cookie. Flutter app: `Authorization: Bearer` manager token.
  const me = (await getCurrentManager()) ?? (request.headers.has("authorization") ? await apiManager(request) : undefined);
  if (!me) return new Response("unauthorized", { status: 401 });
  const sp = new URL(request.url).searchParams;
  const month = sp.get("month") ?? todayBangkok().slice(0, 7);
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) return new Response("invalid month", { status: 400 });
  const type = sp.get("type") ?? "all";
  const seesPay = await canSeePay(me.role);
  if (type === "payroll" && !seesPay) return new Response("forbidden", { status: 403 });
  const first = `${month}-01`, last = lastDay(month), today = todayBangkok();
  const { employees, branches, punches, leaves, requests, holidays, runs, settings } = await collections();
  const [staff, branchList, punchRows, leaveRows, holidayRows, work] = await Promise.all([
    employees.find({}, { projection: SAFE }).sort({ code: 1 }).toArray(), branches.find().toArray(),
    punches.find({ date: { $gte: first, $lte: last } }).toArray(),
    leaves.find({ startDate: { $lte: last }, endDate: { $gte: first } }).sort({ startDate: 1 }).toArray(),
    holidays.find({ _id: { $gte: first, $lte: last } }).toArray(), settings.findOne({ _id: "work" }),
  ]);
  const by = new Map(staff.map((e) => [e._id, e]));
  const branch = new Map(branchList.map((b) => [b._id, b.name]));
  const hol = new Set(holidayRows.map((h) => h._id));
  const shift = typeof work?.shiftStart === "string" ? work.shiftStart : "08:30";
  const sheets: Record<string, () => Promise<Sheet> | Sheet> = {
    attendance: () => ({
      name: "สรุปการลงเวลา",
      columns: [{ header: "รหัส", key: "code", width: 10 }, { header: "ชื่อ", key: "name", width: 26 }, { header: "สาขา", key: "branch", width: 16 }, { header: "วันทำงาน", key: "worked" }, { header: "มาสาย (ครั้ง)", key: "late" }, { header: "สายรวม (นาที)", key: "lateMin" }, { header: "ขาดงาน (วัน)", key: "absent" }, { header: "ลา (วัน)", key: "leave" }],
      rows: staff.filter((e) => e.active && e.startDate <= last).map((e) => {
        const s = summarize(monthRecords(e, month, today, punchRows.filter((p) => p.employee === e._id), leaveRows.filter((l) => l.employee === e._id && l.status === "approved"), hol, e.shiftStart ?? shift));
        return { code: e.code, name: fullName(e), branch: branch.get(e.branchId) ?? "", worked: s.worked, late: s.late, lateMin: s.lateMinutes, absent: s.absent, leave: s.leave };
      }),
    }),
    daily: () => ({
      name: "ลงเวลารายวัน",
      columns: [{ header: "วันที่", key: "date", width: 12 }, { header: "รหัส", key: "code", width: 10 }, { header: "ชื่อ", key: "name", width: 26 }, { header: "เข้างาน", key: "in", width: 10 }, { header: "ออกงาน", key: "out", width: 10 }],
      rows: punchRows.sort((a, b) => a.date.localeCompare(b.date)).map((p) => ({ date: p.date, code: by.get(p.employee)?.code ?? "", name: fullName(by.get(p.employee)), in: thaiWorkTime(p.checkIn), out: p.checkOut ? thaiWorkTime(p.checkOut) : "" })),
    }),
    leave: () => ({
      name: "ใบลา",
      columns: [{ header: "รหัส", key: "code", width: 10 }, { header: "ชื่อ", key: "name", width: 26 }, { header: "ประเภท", key: "type", width: 14 }, { header: "ตั้งแต่", key: "from", width: 12 }, { header: "ถึง", key: "to", width: 12 }, { header: "วัน", key: "days", width: 8 }, { header: "เหตุผล", key: "reason", width: 34 }, { header: "สถานะ", key: "status", width: 14 }],
      rows: leaveRows.map((l) => ({ code: by.get(l.employee)?.code ?? "", name: fullName(by.get(l.employee)), type: LEAVE[l.type], from: l.startDate, to: l.endDate, days: l.days, reason: l.reason, status: STATUS[l.status] })),
    }),
    requests: async () => ({
      name: "คำขอ",
      columns: [{ header: "ยื่นเมื่อ", key: "at", width: 12 }, { header: "รหัส", key: "code", width: 10 }, { header: "ชื่อ", key: "name", width: 26 }, { header: "ประเภท", key: "kind", width: 18 }, { header: "จำนวนเงิน", key: "amount", money: true }, { header: "รายละเอียด", key: "detail", width: 30 }, { header: "สถานะ", key: "status", width: 14 }],
      rows: (await requests.find({ createdAt: { $gte: first, $lt: `${last}T99` } }).sort({ createdAt: 1 }).toArray()).map((r) => ({ at: r.createdAt.slice(0, 10), code: by.get(r.employee)?.code ?? "", name: fullName(by.get(r.employee)), kind: KIND[r.kind], amount: r.kind === "advance" ? r.amount ?? 0 : "", detail: r.note || r.purpose || r.month || "", status: STATUS[r.status] })),
    }),
    payroll: async () => {
      const run = await runs.findOne({ _id: month });
      return {
        name: "เงินเดือน",
        columns: [{ header: "รหัส", key: "code", width: 10 }, { header: "ชื่อ", key: "name", width: 26 }, { header: "สาขา", key: "branch", width: 16 }, { header: "รายได้รวม", key: "gross", money: true }, { header: "รายการหัก", key: "ded", money: true }, { header: "สุทธิ", key: "net", money: true }],
        rows: (run?.payslips ?? []).map((p) => ({ code: p.code, name: p.name, branch: p.branch, gross: p.slip.totalEarnings, ded: p.slip.totalDeductions, net: p.slip.net })),
      };
    },
  };
  const keys = type === "all" ? Object.keys(sheets).filter((k) => k !== "payroll" || seesPay) : type in sheets ? [type] : [];
  if (!keys.length) return new Response("invalid type", { status: 400 });
  const out = await Promise.all(keys.map((k) => sheets[k]()));
  await managerAudit(me, "report.export", "monthly", `${month} · ${keys.join(",")} · แอปมือถือ`);
  return xlsxWorkbookResponse(`${type === "all" ? "report" : type}-${month}.xlsx`, out);
}
