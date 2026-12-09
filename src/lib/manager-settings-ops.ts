import "server-only";
import { managerAudit } from "./audit";
import { collections } from "./mongodb";

type Me = { id: string; name: string; role: "hr" | "executive" };
const text = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const isTime = (v: string) => /^([01]\d|2[0-3]):[0-5]\d$/.test(v);
export const LEAVE_KEYS = ["annual", "sick", "personal", "other"] as const;

// Shared by the /m Server Actions and the mobile API. Each returns an error message, or "" on success.
export async function saveWorkSettingsAs(me: Me, f: FormData, via = "แอปมือถือ"): Promise<string> {
  const shiftStart = text(f, "shiftStart"), shiftEnd = text(f, "shiftEnd");
  if (!isTime(shiftStart) || !isTime(shiftEnd) || shiftEnd <= shiftStart) return "เวลาเข้า-ออกงานไม่ถูกต้อง (เวลาออกต้องหลังเวลาเข้า)";
  const pct = Number(text(f, "advanceLimitPct"));
  if (!Number.isFinite(pct) || pct < 0 || pct > 100) return "วงเงินเบิกล่วงหน้าต้องอยู่ระหว่าง 0-100%";
  const { settings } = await collections();
  await settings.updateOne({ _id: "work" }, { $set: { shiftStart, shiftEnd, advanceLimitPct: pct } }, { upsert: true });
  await managerAudit(me, "settings.work", undefined, `${shiftStart}-${shiftEnd} · ${via}`);
  return "";
}

export async function saveLeaveQuotaAs(me: Me, f: FormData, via = "แอปมือถือ"): Promise<string> {
  const set: Record<string, number> = {};
  for (const k of LEAVE_KEYS) {
    const n = Number(text(f, k));
    if (!Number.isInteger(n) || n < 0 || n > 365) return "สิทธิ์วันลาต้องเป็นจำนวนเต็ม 0-365 (0 = ไม่จำกัด)";
    set[k] = n;
  }
  const { settings } = await collections();
  await settings.updateOne({ _id: "leaveQuota" }, { $set: set }, { upsert: true });
  await managerAudit(me, "settings.leaveQuota", undefined, via);
  return "";
}

/** Executives only: whether HR sees pay figures. */
export async function savePermissionsAs(me: Me, hrSeesSalary: boolean, via = "แอปมือถือ"): Promise<string> {
  if (me.role !== "executive") return "เฉพาะผู้บริหารเท่านั้น";
  const { settings } = await collections();
  await settings.updateOne({ _id: "permissions" }, { $set: { hrSeesSalary } }, { upsert: true });
  await managerAudit(me, "settings.permissions", undefined, via);
  return "";
}
