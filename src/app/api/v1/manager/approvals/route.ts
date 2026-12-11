import { type NextRequest } from "next/server";
import { apiManager, fail, ok } from "@/lib/api-auth";
import { collections } from "@/lib/mongodb";
import { fullName, pendingCounts, SAFE } from "@/lib/manager-data";

/** GET ?tab=leave|requests|tasks&done=1 → { counts, rows[] } (latest 30). Same queries as the /m approvals page. */
export async function GET(request: NextRequest) {
  const me = await apiManager(request);
  if (!me) return fail("กรุณาเข้าสู่ระบบใหม่", 401);
  const q = request.nextUrl.searchParams;
  const tab = q.get("tab") === "requests" || q.get("tab") === "tasks" ? q.get("tab")! : "leave";
  const done = q.get("done") === "1";
  const { employees, leaves, requests, tasks } = await collections();
  const staff = await employees.find({}, { projection: SAFE }).toArray();
  const who = new Map(staff.map((e) => [e._id, e]));
  const name = (id: string) => fullName(who.get(id));
  let rows: Record<string, unknown>[] = [];
  if (tab === "leave") {
    const r = await leaves.find(done ? { status: { $ne: "pending" } } : { status: "pending" }).sort({ createdAt: -1 }).limit(30).toArray();
    rows = r.map((l) => ({ id: l._id, who: name(l.employee), type: l.type, days: l.days, startDate: l.startDate, endDate: l.endDate, reason: l.reason, status: l.status, decisionNote: l.decisionNote, attachment: Boolean(l.attachment), attachmentName: l.attachment?.name, attachmentType: l.attachment?.type }));
  } else if (tab === "requests") {
    const r = await requests.find(done ? { status: { $ne: "pending" } } : { status: "pending" }).sort({ createdAt: -1 }).limit(30).toArray();
    rows = r.map((x) => ({ id: x._id, who: name(x.employee), kind: x.kind, status: x.status, amount: x.amount, month: x.month, certKind: x.certKind, fixDate: x.fixDate, fixIn: x.fixIn, fixOut: x.fixOut, note: x.note || x.purpose, decisionNote: x.decisionNote, proof: Boolean(x.proof) }));
  } else {
    const r = await tasks.find(done ? { status: "done" } : { status: "submitted" }).sort({ updatedAt: -1 }).limit(30).toArray();
    rows = r.map((t) => ({ id: t._id, who: name(t.employee), title: t.title, dueDate: t.dueDate, status: t.status, submitNote: t.submitNote, reviewNote: t.reviewNote, files: (t.submitFiles ?? []).map((f) => ({ name: f.name, type: f.type })) }));
  }
  return ok({ counts: await pendingCounts(), rows });
}
