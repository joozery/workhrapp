import { type NextRequest } from "next/server";
import { apiEmployee, fail, ok } from "@/lib/api-auth";
import { appAudit } from "@/lib/audit";
import { recordPunch } from "@/lib/employee-activity-store";

/** Body: { type: "check-in" | "check-out" }. The app confirms with device biometrics before calling. */
export async function POST(request: NextRequest) {
  const me = await apiEmployee(request);
  if (!me) return fail("unauthorized", 401);
  if (me.mustChangePassword) return fail("กรุณาเปลี่ยนรหัสผ่านก่อน", 403);
  const { type } = await request.json().catch(() => ({}));
  if (type !== "check-in" && type !== "check-out") return fail("คำขอไม่ถูกต้อง");
  const done = await recordPunch(me._id, type, new Date());
  if (!done) return fail(type === "check-in" ? "ลงเวลาเข้างานวันนี้แล้ว" : "ยังไม่ได้ลงเวลาเข้างาน หรือลงเวลาออกแล้ว", 409);
  await appAudit(me, type === "check-in" ? "app.checkin" : "app.checkout");
  return ok({ ok: true });
}
