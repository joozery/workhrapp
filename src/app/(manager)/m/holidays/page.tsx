import { HolidayManager } from "@/components/holiday-manager";
import { requireManager } from "@/lib/current-manager";
import { collections } from "@/lib/mongodb";
import { todayBangkok } from "@/lib/attendance";

export const metadata = { title: "วันหยุดบริษัท | Work HR" };
export const instant = false;

export default async function Holidays() {
  await requireManager();
  const today = todayBangkok();
  const year = today.slice(0, 4);
  const { holidays } = await collections();
  const rows = await holidays.find({ _id: { $gte: `${year}-01-01`, $lte: `${Number(year) + 1}-12-31` } }).sort({ _id: 1 }).toArray();
  return (
    <main className="m-page">
      <div><h1 className="m-title">วันหยุดบริษัท</h1><p className="m-sub">เพิ่ม/ลบแล้วปฏิทินของพนักงานทุกคนเปลี่ยนตามทันที</p></div>
      <HolidayManager today={today} items={rows.map((h) => ({ date: h._id, name: h.name }))} />
    </main>
  );
}
