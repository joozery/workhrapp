import "server-only";
import { collections, type LeaveType } from "./mongodb";

/**
 * Yearly leave days per type (0 = unlimited). HR sets these in the dashboard (settings, _id "leaveQuota").
 * Keep the defaults in step with hrdashboard/src/lib/leave-quota.ts.
 */
export const DEFAULT_QUOTA: Record<LeaveType, number> = { annual: 6, sick: 30, personal: 3, other: 0 };

export async function getLeaveQuota(): Promise<Record<LeaveType, number>> {
  const { settings } = await collections();
  const doc = await settings.findOne({ _id: "leaveQuota" });
  const quota = { ...DEFAULT_QUOTA };
  for (const k of Object.keys(quota) as LeaveType[]) {
    const v = doc?.[k];
    if (typeof v === "number" && Number.isFinite(v) && v >= 0) quota[k] = v;
  }
  return quota;
}

/** Days used in a year; approved and pending both count so queued requests can't add up past the quota. */
export async function leaveUsed(employee: string, year: string): Promise<Record<LeaveType, number>> {
  const { leaves } = await collections();
  const rows = await leaves.find({ employee, status: { $in: ["pending", "approved"] }, startDate: { $gte: `${year}-01-01`, $lte: `${year}-12-31` } }, { projection: { type: 1, days: 1 } }).toArray();
  const used: Record<LeaveType, number> = { annual: 0, sick: 0, personal: 0, other: 0 };
  for (const l of rows) used[l.type] += l.days;
  return used;
}
