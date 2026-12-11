import Link from "next/link";
import { Badge } from "@radix-ui/themes";
import { DecisionButtons } from "@/components/decision-buttons";
import { ProofUpload } from "@/components/proof-upload";
import { RequestBadge } from "@/components/status-badge";
import { requireManager } from "@/lib/current-manager";
import { baht, thaiDate, thaiMonth } from "@/lib/format";
import { collections } from "@/lib/mongodb";
import { fullName, pendingCounts, SAFE } from "@/lib/manager-data";
import { decideLeave, decideRequest, reviewTask } from "../actions";

export const metadata = { title: "อนุมัติ | THR" };
export const instant = false;

const LEAVE = { annual: "ลาพักร้อน", sick: "ลาป่วย", personal: "ลากิจ", other: "ลาอื่นๆ" } as const;
const KIND = { advance: "เบิกเงินล่วงหน้า", slip: "สลิปเงินเดือนย้อนหลัง", certificate: "หนังสือรับรอง", punch: "ขอแก้ไขเวลาลงเวลา" } as const;
const CERT = { work: "หนังสือรับรองการทำงาน", salary: "หนังสือรับรองเงินเดือน" } as const;

type Tab = "leave" | "requests" | "tasks";

export default async function Approvals({ searchParams }: { searchParams: Promise<{ tab?: string; done?: string }> }) {
  await requireManager();
  const sp = await searchParams;
  const tab: Tab = sp.tab === "requests" || sp.tab === "tasks" ? sp.tab : "leave";
  const showDone = sp.done === "1";
  const counts = await pendingCounts();
  const { employees, leaves, requests, tasks } = await collections();
  const staff = await employees.find({}, { projection: SAFE }).toArray();
  const who = new Map(staff.map((e) => [e._id, e]));
  const href = (t: Tab, done = false) => `/m/approvals?tab=${t}${done ? "&done=1" : ""}`;

  const leaveRows = tab === "leave" ? await leaves.find(showDone ? { status: { $ne: "pending" } } : { status: "pending" }).sort({ createdAt: -1 }).limit(30).toArray() : [];
  const reqRows = tab === "requests" ? await requests.find(showDone ? { status: { $ne: "pending" } } : { status: "pending" }).sort({ createdAt: -1 }).limit(30).toArray() : [];
  const taskRows = tab === "tasks" ? await tasks.find(showDone ? { status: "done" } : { status: "submitted" }).sort({ updatedAt: -1 }).limit(30).toArray() : [];

  return (
    <main className="m-page">
      <div className="m-head"><div><h1 className="m-title">อนุมัติ</h1><p className="m-sub">ใบลา คำขอ และงานที่ส่งตรวจ</p></div><Link href="/m/approvals/new" className="m-fab-link">+ บันทึกแทน</Link></div>
      <div className="m-chips">
        <Link className="m-chip" href={href("leave", showDone)} aria-current={tab === "leave"}>ใบลา<em>{counts.leave}</em></Link>
        <Link className="m-chip" href={href("requests", showDone)} aria-current={tab === "requests"}>คำขอ<em>{counts.request}</em></Link>
        <Link className="m-chip" href={href("tasks", showDone)} aria-current={tab === "tasks"}>งาน<em>{counts.task}</em></Link>
      </div>
      <div className="m-chips">
        <Link className="m-chip" href={href(tab)} aria-current={!showDone}>รออนุมัติ</Link>
        <Link className="m-chip" href={href(tab, true)} aria-current={showDone}>ตัดสินแล้ว</Link>
      </div>

      <div className="m-list">
        {tab === "leave" && leaveRows.length === 0 && <p className="m-empty">{showDone ? "ยังไม่มีใบลาที่ตัดสินแล้ว" : "ไม่มีใบลารออนุมัติ 🎉"}</p>}
        {leaveRows.map((l) => (
          <div key={l._id} className="m-card">
            <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
              <div><div className="m-name">{fullName(who.get(l.employee))}</div><div className="m-meta">{LEAVE[l.type]} · {l.days} วัน</div></div>
              {l.status !== "pending" ? <RequestBadge status={l.status} /> : <Badge color="amber" variant="soft">รออนุมัติ</Badge>}
            </div>
            <div style={{ fontSize: 14 }}>{thaiDate(l.startDate)}{l.endDate !== l.startDate ? ` – ${thaiDate(l.endDate)}` : ""}</div>
            {l.reason && <div className="m-meta">เหตุผล: {l.reason}</div>}
            {l.attachment && <div className="m-meta"><a href={`/m/file?kind=leave&id=${encodeURIComponent(l._id)}`} target="_blank" rel="noreferrer">📎 ดูไฟล์แนบ: {l.attachment.name}</a></div>}
            {l.decisionNote && <div className="m-meta">หมายเหตุ: {l.decisionNote}</div>}
            {l.status === "pending" && <DecisionButtons id={l._id} decide={decideLeave} approveTitle={`อนุมัติ${LEAVE[l.type]} ${l.days} วัน?`} approveHint="ระบบจะเช็กสิทธิ์วันลาก่อนอนุมัติ พนักงานจะเห็นผลทันที" />}
          </div>
        ))}

        {tab === "requests" && reqRows.length === 0 && <p className="m-empty">{showDone ? "ยังไม่มีคำขอที่ตัดสินแล้ว" : "ไม่มีคำขอรออนุมัติ 🎉"}</p>}
        {reqRows.map((r) => (
          <div key={r._id} className="m-card">
            <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
              <div><div className="m-name">{fullName(who.get(r.employee))}</div><div className="m-meta">{KIND[r.kind]}</div></div>
              {r.status !== "pending" ? <RequestBadge status={r.status} /> : <Badge color="amber" variant="soft">รออนุมัติ</Badge>}
            </div>
            {r.kind === "advance" && <div style={{ fontSize: 22, fontWeight: 800 }}>฿{baht(r.amount ?? 0)}</div>}
            {r.kind === "slip" && <div>สลิปเดือน {r.month ? thaiMonth(r.month) : "–"}</div>}
            {r.kind === "certificate" && <div>{r.certKind ? CERT[r.certKind] : ""}</div>}
            {r.kind === "punch" && <div>{r.fixDate ? thaiDate(r.fixDate) : ""} · เข้า {r.fixIn}{r.fixOut ? ` ออก ${r.fixOut}` : ""}</div>}
            {(r.note || r.purpose) && <div className="m-meta">{r.note || r.purpose}</div>}
            {r.decisionNote && <div className="m-meta">หมายเหตุ: {r.decisionNote}</div>}
            {r.kind === "advance" && r.status === "approved" && <ProofUpload id={r._id} has={Boolean(r.proof)} />}
            {r.status === "pending" && <DecisionButtons id={r._id} decide={decideRequest} approveTitle={`อนุมัติ${KIND[r.kind]}?`} approveHint={r.kind === "advance" ? "ยอดจะถูกหักจากเงินเดือนงวดนี้ แนบสลิปโอนได้ที่ HR Dashboard" : undefined} />}
          </div>
        ))}

        {tab === "tasks" && taskRows.length === 0 && <p className="m-empty">{showDone ? "ยังไม่มีงานที่เสร็จ" : "ไม่มีงานรอตรวจ 🎉"}</p>}
        {taskRows.map((t) => (
          <div key={t._id} className="m-card">
            <div><div className="m-name" style={{ whiteSpace: "normal" }}>{t.title}</div><div className="m-meta">{fullName(who.get(t.employee))} · กำหนด {thaiDate(t.dueDate)}</div></div>
            {t.submitNote && <div className="m-meta">พนักงานแจ้ง: {t.submitNote}</div>}
            {t.submitFiles?.map((f, i) => <div key={f.key} className="m-meta"><a href={`/m/file?kind=task&id=${encodeURIComponent(t._id)}&n=${i}`} target="_blank" rel="noreferrer">📎 {f.name}</a></div>)}
            {t.reviewNote && <div className="m-meta">ผลตรวจ: {t.reviewNote}</div>}
            {t.status === "submitted" && <DecisionButtons id={t._id} decide={reviewTask} approveLabel="ผ่าน" rejectLabel="ส่งกลับ" approveTitle="ตรวจผ่านและปิดงาน?" approveHint="งานจะถูกปิดเป็นเสร็จแล้ว" />}
            {t.status === "done" && <Badge color="green" variant="soft">เสร็จแล้ว</Badge>}
          </div>
        ))}
      </div>
    </main>
  );
}
