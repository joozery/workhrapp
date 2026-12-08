import { type NextRequest } from "next/server";
import { apiEmployee, fail, ok } from "@/lib/api-auth";
import { visibleSlips } from "@/lib/employee-data";

export async function GET(request: NextRequest) {
  const me = await apiEmployee(request);
  if (!me) return fail("unauthorized", 401);
  const slips = await visibleSlips(me._id);
  return ok({ payslips: slips.map(s => ({ month: s.month, closedAt: s.closedAt, ...s.slip })) });
}
