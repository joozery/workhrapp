import { PageHeader } from "@/components/page-header";
import { todayBangkok } from "@/lib/attendance";
import { requireEmployee } from "@/lib/current-employee";
import { getLeaveQuota, leaveUsed } from "@/lib/leave-quota";
import { collections } from "@/lib/mongodb";
import { RequestsClient } from "./requests-client";

// Per-employee data: always rendered per request, so don't require an instant (prerendered) navigation shell.
export const instant = false;

export default async function RequestsPage() {
  const me = await requireEmployee();
  const { leaves, requests } = await collections();
  const today = todayBangkok();
  const advancePct = await (await collections()).settings.findOne({ _id: "work" }).then((d) => (typeof d?.advanceLimitPct === "number" ? d.advanceLimitPct : 50));
  const [quota, used] = await Promise.all([getLeaveQuota(), leaveUsed(me._id, today.slice(0, 4))]);
  const balances = (Object.keys(quota) as (keyof typeof quota)[]).map((type) => ({ type, quota: quota[type], used: used[type] }));
  const [leaveRows, advanceRows, otRows, fixRows] = await Promise.all([
    leaves.find({ employee: me._id }).sort({ createdAt: -1 }).limit(50).toArray(),
    requests.find({ employee: me._id, kind: "advance" }).sort({ createdAt: -1 }).limit(50).toArray(),
    requests.find({ employee: me._id, kind: "ot" }).sort({ createdAt: -1 }).limit(50).toArray(),
    requests.find({ employee: me._id, kind: "punch" }).sort({ createdAt: -1 }).limit(50).toArray(),
  ]);
  return (
    <>
      <PageHeader title="ลางาน / เบิกเงิน" subtitle="ยื่นคำขอและติดตามสถานะ" />
      <RequestsClient
        today={today}
        balances={balances}
        salary={Math.floor((me.salary * advancePct) / 100)}
        leaves={leaveRows.map((l) => ({ id: l._id, type: l.type, from: l.startDate, to: l.endDate, days: l.days, reason: l.reason, status: l.status, note: l.decisionNote }))}
        fixes={fixRows.map((o) => ({ id: o._id, date: o.fixDate ?? "", checkIn: o.fixIn ?? "", checkOut: o.fixOut ?? "", reason: o.note ?? "", status: o.status, decisionNote: o.decisionNote }))}
        overtimes={otRows.map((o) => ({ id: o._id, date: o.otDate ?? o.createdAt.slice(0, 10), hours: o.otHours ?? 0, reason: o.note ?? "", status: o.status, decisionNote: o.decisionNote }))}
        advances={advanceRows.map((a) => ({ id: a._id, date: a.createdAt.slice(0, 10), amount: a.amount ?? 0, note: a.note, hasProof: Boolean(a.proof), status: a.status, decisionNote: a.decisionNote }))}
      />
    </>
  );
}
