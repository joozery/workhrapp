import { type NextRequest } from "next/server";
import { apiManager, fail, ok } from "@/lib/api-auth";
import { generatePerfReportAs, savedPerfReport } from "@/lib/manager-ai";
import { todayBangkok } from "@/lib/attendance";

/** GET ?month=YYYY-MM → saved AI performance report (if any) and whether an AI key is configured. */
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const me = await apiManager(request);
  if (!me) return fail("กรุณาเข้าสู่ระบบใหม่", 401);
  const { id } = await params;
  const month = request.nextUrl.searchParams.get("month") ?? todayBangkok().slice(0, 7);
  return ok({ month, ...(await savedPerfReport(id, month)) });
}

/** POST { month } → asks the AI (counts against the monthly call budget) and saves the report. */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const me = await apiManager(request);
  if (!me) return fail("กรุณาเข้าสู่ระบบใหม่", 401);
  const { id } = await params;
  const b = await request.json().catch(() => ({}));
  const month = String(b.month ?? todayBangkok().slice(0, 7));
  const error = await generatePerfReportAs(me, id, month);
  return error ? fail(error, 409) : ok({ month, ...(await savedPerfReport(id, month)) });
}
