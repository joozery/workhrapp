import { type NextRequest } from "next/server";
import { apiManager, fail, ok } from "@/lib/api-auth";
import { dayBoard, fullName, todayBangkok } from "@/lib/manager-data";

/** GET ?date=YYYY-MM-DD (not in the future; default today) → everyone's status that day, same rules as /m/attendance. */
export async function GET(request: NextRequest) {
  if (!(await apiManager(request))) return fail("กรุณาเข้าสู่ระบบใหม่", 401);
  const today = todayBangkok();
  const q = request.nextUrl.searchParams.get("date") ?? "";
  const date = /^\d{4}-\d{2}-\d{2}$/.test(q) && q <= today ? q : today;
  const { rows, holiday } = await dayBoard(date);
  return ok({
    date, today, holiday: holiday ?? null,
    rows: rows.map((r) => ({ id: r.employee._id, ini: (r.employee.nickname || r.employee.firstName), photo: Boolean(r.employee.photo), name: fullName(r.employee), branch: r.branch?.name ?? "", status: r.status, checkIn: r.checkIn ?? null, checkOut: r.checkOut ?? null, lateMinutes: r.lateMinutes })),
  });
}
