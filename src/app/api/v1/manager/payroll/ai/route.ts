import { type NextRequest } from "next/server";
import { apiManager, fail, ok } from "@/lib/api-auth";
import { todayBangkok } from "@/lib/attendance";
import { generatePayrollReportAs, savedPayrollReport } from "@/lib/manager-ai";

export async function GET(request: NextRequest) {
  const me = await apiManager(request);
  if (!me) return fail("กรุณาเข้าสู่ระบบใหม่", 401);
  const month = request.nextUrl.searchParams.get("month") ?? todayBangkok().slice(0, 7);
  return ok({ month, ...(await savedPayrollReport(month)) });
}

/** POST { month } → AI summary of the payroll month vs. the previous one (counts against the monthly AI budget). */
export async function POST(request: NextRequest) {
  const me = await apiManager(request);
  if (!me) return fail("กรุณาเข้าสู่ระบบใหม่", 401);
  const b = await request.json().catch(() => ({}));
  const month = String(b.month ?? todayBangkok().slice(0, 7));
  const error = await generatePayrollReportAs(me, month);
  return error ? fail(error, 409) : ok({ month, ...(await savedPayrollReport(month)) });
}
