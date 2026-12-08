import { type NextRequest } from "next/server";
import { apiEmployee, fail, ok } from "@/lib/api-auth";
import { summarize } from "@/lib/attendance";
import { attendanceFor, currentMonth } from "@/lib/employee-data";

export async function GET(request: NextRequest) {
  const me = await apiEmployee(request);
  if (!me) return fail("unauthorized", 401);
  const m = request.nextUrl.searchParams.get("month") ?? currentMonth();
  if (!/^\d{4}-\d{2}$/.test(m)) return fail("เดือนไม่ถูกต้อง");
  const records = await attendanceFor(me, m);
  return ok({ month: m, summary: summarize(records), records });
}
