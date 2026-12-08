import { redirect } from "next/navigation";
import { AUDIT_ACTIONS } from "@/lib/audit-labels";
import { requireManager } from "@/lib/current-manager";
import { mongo } from "@/lib/mongodb";

export const metadata = { title: "ประวัติการใช้งาน | Work HR" };
export const instant = false;

type Log = { _id: string; at: string; userName: string; action: string; target?: string; detail?: string };

export default async function Audit() {
  const me = await requireManager();
  if (me.role !== "executive") redirect("/m/more");
  const rows = await (await mongo()).collection<Log>("auditLogs").find({}).sort({ at: -1 }).limit(60).toArray();
  const when = (iso: string) => new Intl.DateTimeFormat("th-TH", { dateStyle: "short", timeStyle: "short", timeZone: "Asia/Bangkok" }).format(new Date(iso));
  return (
    <main className="m-page">
      <div><h1 className="m-title">ประวัติการใช้งาน</h1><p className="m-sub">60 รายการล่าสุด · เห็นเฉพาะผู้บริหาร</p></div>
      <div className="m-list">
        {rows.map((r) => (
          <div key={r._id} className="m-card" style={{ gap: 2 }}>
            <strong style={{ fontSize: 14 }}>{(AUDIT_ACTIONS as Record<string, string>)[r.action] ?? r.action}</strong>
            <span className="m-meta">{r.userName} · {when(r.at)}</span>
            {(r.target || r.detail) && <span className="m-meta" style={{ overflowWrap: "anywhere" }}>{[r.target, r.detail].filter(Boolean).join(" · ")}</span>}
          </div>
        ))}
      </div>
    </main>
  );
}
