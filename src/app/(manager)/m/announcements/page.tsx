import { AnnouncementManager } from "@/components/announcement-manager";
import { requireManager } from "@/lib/current-manager";
import { collections } from "@/lib/mongodb";

export const metadata = { title: "ข่าวสาร | Work HR" };
export const instant = false;

export default async function Announcements() {
  await requireManager();
  const { announcements } = await collections();
  const rows = await announcements.find({}).sort({ createdAt: -1 }).limit(30).toArray();
  return (
    <main className="m-page">
      <div><h1 className="m-title">ข่าวสาร</h1><p className="m-sub">ประกาศถึงพนักงานทุกคน แสดงที่หน้าหลักของแอป</p></div>
      <AnnouncementManager items={rows.map((a) => ({ id: a._id, title: a.title, body: a.body, at: a.createdAt.slice(0, 10) }))} />
    </main>
  );
}
