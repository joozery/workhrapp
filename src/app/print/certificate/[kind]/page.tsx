import { notFound } from "next/navigation";
import { addDays, todayBangkok } from "@/lib/attendance";
import { CertificateDocument } from "@/components/certificate-document";
import { getDocSettings } from "@/lib/doc-settings-db";
import { requireEmployee } from "@/lib/current-employee";
import { collections } from "@/lib/mongodb";

const KINDS = ["work", "salary"] as const;

// Per-employee page (reads the session): let it render on request instead of being prerendered.
export const instant = false;

export default async function CertificatePage({ params, searchParams }: PageProps<"/print/certificate/[kind]">) {
  const { kind } = await params;
  const requestParam = (await searchParams).request;
  const requestId = typeof requestParam === "string" ? requestParam : undefined;
  if (!KINDS.includes(kind as (typeof KINDS)[number])) notFound();
  const me = await requireEmployee();
  // Only a certificate HR has approved can be opened.
  const { requests, employees, branches, punches } = await collections();
  const approved = await requests.findOne({ ...(requestId ? { _id: requestId } : {}), employee: me._id, kind: "certificate", certKind: kind as "work" | "salary", status: "approved" }, { sort: { createdAt: -1 } });
  if (!approved) notFound();
  const docs = await getDocSettings(approved.docBranchId ?? me.branchId);
  const branch = approved.docBranchId && approved.docBranchId !== me.branchId
    ? (await branches.findOne({ _id: approved.docBranchId })) ?? me.branch
    : me.branch;
  const doc = await employees.findOne({ _id: me._id }, { projection: { idCard: 1 } });
  const since = addDays(todayBangkok(), -183);
  const workedDays = await punches.countDocuments({ employee: me._id, date: { $gte: since } });
  return <CertificateDocument employee={{ ...me, branch }} idCard={doc?.idCard} workedDays={workedDays} since={since} kind={kind as "work" | "salary"} docs={docs} assetRequestId={approved._id} />;
}
