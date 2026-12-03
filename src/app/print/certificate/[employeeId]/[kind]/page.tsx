import { notFound } from "next/navigation";
import { CertificateDocument } from "@/components/certificate-document";
import { employees } from "@/lib/mock";

const KINDS = ["work", "salary"] as const;

export function generateStaticParams() {
  return employees.flatMap((e) => KINDS.map((kind) => ({ employeeId: e.id, kind })));
}

export default async function CertificatePage({ params }: PageProps<"/print/certificate/[employeeId]/[kind]">) {
  const { employeeId, kind } = await params;
  const employee = employees.find((e) => e.id === employeeId);
  if (!employee || !KINDS.includes(kind as (typeof KINDS)[number])) notFound();
  return <CertificateDocument employee={employee} kind={kind as "work" | "salary"} />;
}
