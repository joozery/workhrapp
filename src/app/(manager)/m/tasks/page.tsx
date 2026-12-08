import Link from "next/link";
import { Badge } from "@radix-ui/themes";
import { requireManager } from "@/lib/current-manager";
import { thaiDate } from "@/lib/format";
import { collections, type TaskStatus } from "@/lib/mongodb";
import { fullName, SAFE } from "@/lib/manager-data";
import { todayBangkok } from "@/lib/attendance";

export const metadata = { title: "งาน | Work HR" };
export const instant = false;

const STATUS: Record<TaskStatus, { label: string; color: "gray" | "blue" | "amber" | "green" }> = { todo: { label: "รอเริ่ม", color: "gray" }, doing: { label: "กำลังทำ", color: "blue" }, submitted: { label: "รอตรวจ", color: "amber" }, done: { label: "เสร็จแล้ว", color: "green" } };

export default async function Tasks({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  await requireManager();
  const { status } = await searchParams;
  const filter = status && status in STATUS ? (status as TaskStatus) : undefined;
  const { tasks, employees } = await collections();
  const [rows, staff] = await Promise.all([tasks.find(filter ? { status: filter } : {}).sort({ dueDate: 1 }).limit(60).toArray(), employees.find({}, { projection: SAFE }).toArray()]);
  const who = new Map(staff.map((e) => [e._id, e]));
  const today = todayBangkok();
  return (
    <main className="m-page">
      <div className="m-head"><div><h1 className="m-title">งานที่มอบหมาย</h1><p className="m-sub">ตรวจงานที่ส่งได้ที่แท็บอนุมัติ</p></div><Link href="/m/tasks/new" className="m-fab-link">+ มอบหมาย</Link></div>
      <div className="m-chips">
        <Link className="m-chip" href="/m/tasks" aria-current={!filter}>ทั้งหมด</Link>
        {(Object.keys(STATUS) as TaskStatus[]).map((k) => <Link key={k} className="m-chip" href={`/m/tasks?status=${k}`} aria-current={filter === k}>{STATUS[k].label}</Link>)}
      </div>
      <div className="m-list">
        {rows.length === 0 && <p className="m-empty">ไม่มีงาน</p>}
        {rows.map((t) => (
          <div key={t._id} className="m-card">
            <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}><div className="m-name" style={{ whiteSpace: "normal" }}>{t.title}</div><Badge color={STATUS[t.status].color} variant="soft">{STATUS[t.status].label}</Badge></div>
            <div className="m-meta">{fullName(who.get(t.employee))} · กำหนด {thaiDate(t.dueDate)}{t.status !== "done" && t.dueDate < today ? " · เลยกำหนด" : ""}</div>
            {t.description && <div className="m-meta">{t.description}</div>}
          </div>
        ))}
      </div>
    </main>
  );
}
