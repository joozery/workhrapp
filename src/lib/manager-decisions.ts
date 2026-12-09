import "server-only";
import { managerAudit } from "./audit";
import { collections, type LeaveType } from "./mongodb";
import { sendPush } from "./push";

type Me = { id: string; name: string };
const LEAVE_LABEL: Record<LeaveType, string> = { annual: "ลาพักร้อน", sick: "ลาป่วย", personal: "ลากิจ", other: "ลาอื่นๆ" };
const DEFAULT_QUOTA: Record<LeaveType, number> = { annual: 6, sick: 30, personal: 3, other: 0 };
export type Decision = "approved" | "rejected";
export const isDecision = (v: unknown): v is Decision => v === "approved" || v === "rejected";

// Shared by the /m Server Actions and the mobile API. Each returns an error message, or "" on success.
/** Returns an error message, or "" on success. Same rules as the dashboard: only pending leaves, quota checked on approval. */
export async function decideLeaveAs(me: Me, id: string, decision: Decision, note: string, via = "แอปมือถือ"): Promise<string> {
  if (!isDecision(decision)) return "คำสั่งไม่ถูกต้อง";
  const { leaves, settings } = await collections();
  const leave = await leaves.findOne({ _id: id, status: "pending" });
  if (!leave) return "ใบลานี้ถูกดำเนินการไปแล้วหรือไม่พบข้อมูล";
  if (decision === "approved") {
    const doc = await settings.findOne({ _id: "leaveQuota" });
    const v = doc?.[leave.type];
    const quota = typeof v === "number" && Number.isFinite(v) && v >= 0 ? v : DEFAULT_QUOTA[leave.type];
    if (quota > 0) {
      const year = leave.startDate.slice(0, 4);
      const rows = await leaves.find({ employee: leave.employee, type: leave.type, status: "approved", startDate: { $gte: `${year}-01-01`, $lte: `${year}-12-31` } }).toArray();
      const used = rows.reduce((sum, l) => sum + l.days, 0);
      if (used + leave.days > quota) return `อนุมัติไม่ได้: เกินสิทธิ์${LEAVE_LABEL[leave.type]} (ใช้ไป ${used} + ขอ ${leave.days} จากสิทธิ์ ${quota} วัน)`;
    }
  }
  const result = await leaves.updateOne({ _id: id, status: "pending" }, { $set: { status: decision, decidedBy: me.id, decidedAt: new Date().toISOString(), decisionNote: note.trim().slice(0, 300) } });
  if (result.matchedCount === 0) return "ใบลานี้ถูกดำเนินการไปแล้วหรือไม่พบข้อมูล";
  await sendPush([leave.employee], decision === "approved" ? "ใบลาได้รับอนุมัติ" : "ใบลาไม่ได้รับอนุมัติ", note.trim().slice(0, 100) || "ดูรายละเอียดในแอป");
  await managerAudit(me, "leave.decide", id, `${decision}${note.trim() ? " · " + note.trim().slice(0, 100) : ""} · ${via}`);
  return "";
}

export async function decideRequestAs(me: Me, id: string, decision: Decision, note: string, via = "แอปมือถือ"): Promise<string> {
  if (!isDecision(decision)) return "คำสั่งไม่ถูกต้อง";
  const { requests, punches } = await collections();
  const found = await requests.findOne({ _id: id, status: "pending" });
  if (!found) return "คำขอนี้ถูกดำเนินการไปแล้วหรือไม่พบข้อมูล";
  const result = await requests.updateOne({ _id: id, status: "pending" }, { $set: { status: decision, decidedBy: me.id, decidedAt: new Date().toISOString(), decisionNote: note.trim().slice(0, 300) } });
  if (result.matchedCount === 0) return "คำขอนี้ถูกดำเนินการไปแล้วหรือไม่พบข้อมูล";
  if (decision === "approved" && found.kind === "punch" && found.fixDate && found.fixIn) {
    const at = (t: string) => new Date(`${found.fixDate}T${t}:00+07:00`).toISOString();
    await punches.updateOne({ employee: found.employee, date: found.fixDate }, { $set: { checkIn: at(found.fixIn), checkOut: found.fixOut ? at(found.fixOut) : null } }, { upsert: true });
  }
  await sendPush([found.employee], `${decision === "approved" ? "อนุมัติ" : "ไม่อนุมัติ"}: คำขอของคุณ`, note.trim().slice(0, 100) || "ดูรายละเอียดในแอป");
  await managerAudit(me, "request.decide", id, `${decision}${note.trim() ? " · " + note.trim().slice(0, 100) : ""} · ${via}`);
  return "";
}

export async function reviewTaskAs(me: Me, id: string, decision: Decision, note: string, via = "แอปมือถือ"): Promise<string> {
  if (!isDecision(decision)) return "คำสั่งไม่ถูกต้อง";
  const now = new Date().toISOString();
  const { tasks } = await collections();
  const result = await tasks.updateOne(
    { _id: id, status: "submitted" },
    decision === "approved"
      ? { $set: { status: "done", completedAt: now, updatedAt: now, reviewNote: note.trim().slice(0, 300) } }
      : { $set: { status: "doing", updatedAt: now, reviewNote: note.trim().slice(0, 300) || "ส่งกลับให้แก้ไข" }, $unset: { submittedAt: "" } },
  );
  if (result.matchedCount === 0) return "งานนี้ถูกตรวจไปแล้วหรือไม่พบข้อมูล";
  await managerAudit(me, "task.review", id, `${decision}${note.trim() ? " · " + note.trim().slice(0, 100) : ""} · ${via}`);
  return "";
}

