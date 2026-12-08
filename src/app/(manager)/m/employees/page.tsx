import Link from "next/link";
import { Badge } from "@radix-ui/themes";
import { StaffAvatar } from "@/components/staff-avatar";
import { requireManager } from "@/lib/current-manager";
import { activeStaff, fullName } from "@/lib/manager-data";

export const metadata = { title: "พนักงาน | Work HR" };
export const instant = false;

export default async function Employees({ searchParams }: { searchParams: Promise<{ q?: string; branch?: string }> }) {
  await requireManager();
  const sp = await searchParams;
  const q = (sp.q ?? "").trim().toLowerCase().slice(0, 60);
  const { staff, branchOf, branchList } = await activeStaff();
  const branch = branchList.some((b) => b._id === sp.branch) ? sp.branch : undefined;
  const shown = staff.filter((e) => (!branch || e.branchId === branch) && (!q || [e.code, e.firstName, e.lastName, e.nickname, e.position].some((v) => v?.toLowerCase().includes(q))));
  const link = (b?: string) => `/m/employees${b ? `?branch=${b}` : ""}`;

  return (
    <main className="m-page">
      <div className="m-head"><div><h1 className="m-title">พนักงาน</h1><p className="m-sub">{staff.length} คนที่ทำงานอยู่</p></div><Link href="/m/employees/new" className="m-fab-link">+ เพิ่ม</Link></div>
      <form action="/m/employees">
        {branch && <input type="hidden" name="branch" value={branch} />}
        <input className="m-search" name="q" defaultValue={sp.q ?? ""} placeholder="ค้นหาชื่อ รหัส หรือตำแหน่ง" enterKeyHint="search" />
      </form>
      <div className="m-chips">
        <Link className="m-chip" href={link()} aria-current={!branch}>ทุกสาขา</Link>
        {branchList.map((b) => <Link key={b._id} className="m-chip" href={link(b._id)} aria-current={branch === b._id}>{b.name}</Link>)}
      </div>
      <div className="m-list">
        {shown.length === 0 && <p className="m-empty">ไม่พบพนักงาน</p>}
        {shown.map((e) => (
          <Link key={e._id} href={`/m/employees/${e._id}`} className="m-row">
            <StaffAvatar e={e} />
            <div className="m-grow"><div className="m-name">{fullName(e)}</div><div className="m-meta">{e.code} · {e.position} · {branchOf.get(e.branchId)?.name}</div></div>
            {e.nickname && <Badge color="gray" variant="soft">{e.nickname}</Badge>}
          </Link>
        ))}
      </div>
    </main>
  );
}
