import { notFound } from "next/navigation";
import { Suspense } from "react";
import { LoadingScreen } from "@/components/loading-screen";
import { SlipDocument } from "@/components/slip-document";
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
  if (!slip) notFound();
  return <SlipDocument employee={me} month={month} slip={slip.slip} />;
}
