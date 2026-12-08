import { notFound } from "next/navigation";
import { CertificateDocument } from "@/components/certificate-document";
import { getDocSettings } from "@/lib/doc-settings-db";
import { requireEmployee } from "@/lib/current-employee";
import { collections } from "@/lib/mongodb";

const KINDS = ["work", "salary"] as const;

// Per-employee page (reads the session): let it render on request instead of being prerendered.
export const instant = false;

export default async function CertificatePage({ params }: PageProps<"/print/certificate/[kind]">) {
  const { kind } = await params;
  if (!KINDS.includes(kind as (typeof KINDS)[number])) notFound();
  const me = await requireEmployee();
  // Only a certificate HR has approved can be opened.
  const { requests, employees, punches } = await collections();
  const approved = await requests.findOne({ employee: me._id, kind: "certificate", certKind: kind as "work" | "salary", status: "approved" }, { sort: { createdAt: -1 } });
  if (!approved) notFound();
  const docs = await getDocSettings();
  const doc = await employees.findOne({ _id: me._id }, { projection: { idCard: 1 } });
  const since = new Date(Date.now() - 183 * 86_400_000).toISOString().slice(0, 10);
  const workedDays = await punches.countDocuments({ employee: me._id, date: { $gte: since } });
  return <CertificateDocument employee={me} idCard={doc?.idCard} workedDays={workedDays} since={since} kind={kind as "work" | "salary"} docs={docs} />;
}
