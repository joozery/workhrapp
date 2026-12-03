import { CURRENT_EMPLOYEE_ID, docRequests, PAYROLL_MONTHS } from "@/lib/mock";
import { PageHeader } from "@/components/page-header";
import { DocumentsClient } from "./documents-client";

export default function DocumentsPage() {
  return (
    <>
      <PageHeader title="เอกสารของฉัน" subtitle="สลิปเงินเดือน และหนังสือรับรอง" />
      <DocumentsClient
        employeeId={CURRENT_EMPLOYEE_ID}
        months={PAYROLL_MONTHS}
        initialRequests={docRequests.filter((r) => r.employeeId === CURRENT_EMPLOYEE_ID)}
      />
    </>
  );
}
