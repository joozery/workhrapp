import { type NextRequest } from "next/server";
import { apiManager, fail, ok } from "@/lib/api-auth";
import { collections } from "@/lib/mongodb";
import { savePermissionsAs, saveLeaveQuotaAs, saveWorkSettingsAs } from "@/lib/manager-settings-ops";

const QUOTA = { annual: 6, sick: 30, personal: 3, other: 0 } as const;

/** GET → work time, leave quota and (executive) pay-visibility permission, same defaults as /m/settings. */
export async function GET(request: NextRequest) {
  const me = await apiManager(request);
  if (!me) return fail("กรุณาเข้าสู่ระบบใหม่", 401);
  const { settings } = await collections();
  const [work, quota, perm] = await Promise.all([settings.findOne({ _id: "work" }), settings.findOne({ _id: "leaveQuota" }), settings.findOne({ _id: "permissions" })]);
  const q = (k: keyof typeof QUOTA) => (typeof quota?.[k] === "number" ? (quota[k] as number) : QUOTA[k]);
  return ok({
    role: me.role,
    work: {
      shiftStart: typeof work?.shiftStart === "string" ? work.shiftStart : "08:30",
      shiftEnd: typeof work?.shiftEnd === "string" ? work.shiftEnd : "17:30",
      advanceLimitPct: typeof work?.advanceLimitPct === "number" ? work.advanceLimitPct : 50,
      latePenalty: typeof work?.latePenalty === "number" ? work.latePenalty : 0,
      lateGraceMinutes: typeof work?.lateGraceMinutes === "number" ? work.lateGraceMinutes : 0,
      lateFreeCount: typeof work?.lateFreeCount === "number" ? work.lateFreeCount : 0,
      lateAlert: typeof work?.lateAlert === "number" ? work.lateAlert : 3,
      absentAlert: typeof work?.absentAlert === "number" ? work.absentAlert : 2,
      staleDays: typeof work?.staleDays === "number" ? work.staleDays : 3,
    },
    leaveQuota: { annual: q("annual"), sick: q("sick"), personal: q("personal"), other: q("other") },
    ...(me.role === "executive" ? { hrSeesSalary: (perm as { hrSeesSalary?: boolean } | null)?.hrSeesSalary !== false } : {}),
  });
}

/** POST { section: "work"|"leaveQuota"|"permissions", ...fields } */
export async function POST(request: NextRequest) {
  const me = await apiManager(request);
  if (!me) return fail("กรุณาเข้าสู่ระบบใหม่", 401);
  const b = await request.json().catch(() => ({}));
  const via = "แอป Flutter";
  let error: string;
  if (b.section === "work") {
    const f = new FormData();
    for (const k of ["shiftStart", "shiftEnd", "advanceLimitPct", "latePenalty", "lateGraceMinutes", "lateFreeCount", "lateAlert", "absentAlert", "staleDays"]) if (b[k] !== undefined) f.set(k, String(b[k]));
    error = await saveWorkSettingsAs(me, f, via);
  } else if (b.section === "leaveQuota") {
    const f = new FormData();
    for (const k of ["annual", "sick", "personal", "other"]) if (b[k] !== undefined) f.set(k, String(b[k]));
    error = await saveLeaveQuotaAs(me, f, via);
  } else if (b.section === "permissions") error = await savePermissionsAs(me, b.hrSeesSalary === true, via);
  else return fail("ข้อมูลไม่ถูกต้อง");
  return error ? fail(error, 409) : ok({ ok: true });
}
