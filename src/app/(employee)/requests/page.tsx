import { advances, CURRENT_EMPLOYEE_ID } from "@/lib/mock";
import { PageHeader } from "@/components/page-header";
import { RequestsClient } from "./requests-client";

export default function RequestsPage() {
  return (
    <>
      <PageHeader title="ลางาน / เบิกเงิน" subtitle="ยื่นคำขอและติดตามสถานะ" />
      <RequestsClient initialAdvances={advances.filter((a) => a.employeeId === CURRENT_EMPLOYEE_ID)} />
    </>
  );
}
