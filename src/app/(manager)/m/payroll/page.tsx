import Link from "next/link";
import { canSeePay, requireManager } from "@/lib/current-manager";
import { baht, thaiMonth } from "@/lib/format";
import { collections } from "@/lib/mongodb";

export const metadata = { title: "เงินเดือน | Work HR" };
export const instant = false;

export default async function Payroll({ searchParams }: { searchParams: Promise<{ month?: string }> }) {
  const me = await requireManager();
  if (!(await canSeePay(me.role))) {
    return <main className="m-page"><h1 className="m-title">เงินเดือน</h1><p className="m-empty">ผู้บริหารปิดสิทธิ์การมองเห็นข้อมูลเงินเดือนของ HR ไว้</p></main>;
  }
  const { runs } = await collections();
  const list = await runs.find({}, { projection: { closedAt: 1, closedBy: 1, "payslips.slip.net": 1 } }).sort({ _id: -1 }).toArray();
  const { month: want } = await searchParams;
  const month = list.some((r) => r._id === want) ? want! : list[0]?._id;
  const run = month ? await runs.findOne({ _id: month }) : null;
  const total = run?.payslips.reduce((s, p) => s + p.slip.net, 0) ?? 0;
  const gross = run?.payslips.reduce((s, p) => s + p.slip.totalEarnings, 0) ?? 0;

  return (
    <main className="m-page">
      <div><h1 className="m-title">เงินเดือน</h1><p className="m-sub">เฉพาะงวดที่ปิดแล้ว · การปิดงวดทำที่ HR Dashboard</p></div>
      {list.length === 0 && <p className="m-empty">ยังไม่มีงวดที่ปิด</p>}
      <div className="m-chips">{list.map((r) => <Link key={r._id} className="m-chip" href={`/m/payroll?month=${r._id}`} aria-current={r._id === month}>{thaiMonth(`${r._id}-01`)}</Link>)}</div>
      {run && (
        <>
          <div className="m-tiles">
            <div className="m-tile"><span>รายได้รวม</span><strong style={{ fontSize: 20 }}>฿{baht(gross)}</strong></div>
            <div className="m-tile" data-tone="good"><span>จ่ายสุทธิ</span><strong style={{ fontSize: 20 }}>฿{baht(total)}</strong></div>
          </div>
          <p className="m-meta">ปิดงวดเมื่อ {run.closedAt.slice(0, 10)} โดย {run.closedBy}</p>
          <div className="m-list">
            {run.payslips.map((p) => (
              <div key={p.employee} className="m-row">
                <div className="m-grow"><div className="m-name">{p.name}</div><div className="m-meta">{p.code} · {p.branch}{p.absentDays ? ` · ขาด ${p.absentDays} วัน` : ""}</div></div>
                <strong>฿{baht(p.slip.net)}</strong>
              </div>
            ))}
          </div>
        </>
      )}
    </main>
  );
}
