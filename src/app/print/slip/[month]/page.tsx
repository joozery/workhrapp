import { Suspense } from "react";
import { LoadingScreen } from "@/components/loading-screen";
import { SlipDocument } from "@/components/slip-document";
import { getDocSettings } from "@/lib/doc-settings-db";
import { requireEmployee } from "@/lib/current-employee";
import { visibleSlips } from "@/lib/employee-data";

export default function SlipPage({ params }: PageProps<"/print/slip/[month]">) {
  return (
    <Suspense fallback={<LoadingScreen document />}>
      <SlipContent params={params} />
    </Suspense>
  );
}

async function SlipContent({ params }: Pick<PageProps<"/print/slip/[month]">, "params">) {
  const { month } = await params;
  // The employee comes from the session, never from the URL, so nobody can open someone else's slip.
  const me = await requireEmployee();
  const slip = (await visibleSlips(me._id)).find((s) => s.month === month);
  if (!slip) {
    // Not a 404: the slip simply doesn't exist yet (e.g. an approved back-slip request for a month HR hasn't closed).
    return (
      <div className="a4" style={{ textAlign: "center", padding: "48px 20px" }}>
        <p style={{ fontWeight: 700, fontSize: 17 }}>ยังไม่มีสลิปเงินเดือนของเดือนนี้</p>
        <p style={{ marginTop: 8, color: "#555" }}>สลิปจะแสดงเมื่อฝ่ายบุคคลปิดงวดเงินเดือนของเดือนนั้นแล้ว หากเรื่องนี้ค้างนาน กรุณาติดต่อฝ่ายบุคคล</p>
      </div>
    );
  }
  return <SlipDocument employee={me} month={month} slip={slip.slip} docs={await getDocSettings(me.branchId)} />;
}
