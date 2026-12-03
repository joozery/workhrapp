import { notFound } from "next/navigation";
import { Suspense } from "react";
import { LoadingScreen } from "@/components/loading-screen";
import { SlipDocument } from "@/components/slip-document";
import { employees, PAYROLL_MONTHS } from "@/lib/mock";
import { computePayslip } from "@/lib/payroll";

/** id = <employeeId>_<YYYY-MM> */
export function generateStaticParams() {
  return employees.flatMap((e) => PAYROLL_MONTHS.map((m) => ({ id: `${e.id}_${m}` })));
}

export default function SlipPage({ params }: PageProps<"/print/slip/[id]">) {
  return (
    <Suspense fallback={<LoadingScreen document />}>
      <SlipContent params={params} />
    </Suspense>
  );
}

async function SlipContent({ params }: Pick<PageProps<"/print/slip/[id]">, "params">) {
  const { id } = await params;
  const [employeeId, month] = id.split("_");
  if (!employees.some((e) => e.id === employeeId) || !PAYROLL_MONTHS.includes(month)) notFound();
  return <SlipDocument slip={computePayslip(employeeId, month)} />;
}
