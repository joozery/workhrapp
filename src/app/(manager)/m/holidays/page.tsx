import { requireManager } from "@/lib/current-manager";
import { thaiDate } from "@/lib/format";
import { collections } from "@/lib/mongodb";
import { todayBangkok } from "@/lib/attendance";

export const metadata = { title: "วันหยุดบริษัท | Work HR" };
export const instant = false;

export default async function Holidays() {
  await requireManager();
  const year = todayBangkok().slice(0, 4);
  const { holidays } = await collections();
  const rows = await holidays.find({ _id: { $gte: `${year}-01-01`, $lte: `${year}-12-31` } }).sort({ _id: 1 }).toArray();
  const today = todayBangkok();
  return (
    <main className="m-page">
      <div><h1 className="m-title">วันหยุดบริษัท</h1><p className="m-sub">ปี {Number(year) + 543} · แก้ไขได้ที่ HR Dashboard</p></div>
      <div className="m-list">
        {rows.length === 0 && <p className="m-empty">ยังไม่มีวันหยุด</p>}
        {rows.map((h) => <div key={h._id} className="m-row" style={h._id < today ? { opacity: 0.55 } : undefined}><div className="m-grow"><div className="m-name">{h.name}</div><div className="m-meta">{thaiDate(h._id)}</div></div></div>)}
      </div>
    </main>
  );
}
