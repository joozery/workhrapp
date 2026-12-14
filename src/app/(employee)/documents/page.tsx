import { PageHeader } from "@/components/page-header";
import { requireEmployee } from "@/lib/current-employee";
import { visibleSlips } from "@/lib/employee-data";
import { collections } from "@/lib/mongodb";
import { getDocSettings } from "@/lib/doc-settings-db";
import { DocumentsClient, type DocRequest } from "./documents-client";

// Per-employee data: always rendered per request, so don't require an instant (prerendered) navigation shell.
export const instant = false;

export default async function DocumentsPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const { tab } = await searchParams;
  const me = await requireEmployee();
  const { requests } = await collections();
  const [slips, rows, docs] = await Promise.all([
    visibleSlips(me._id),
    requests.find({ employee: me._id, kind: { $in: ["slip", "certificate"] } }).sort({ createdAt: -1 }).limit(50).toArray(),
    getDocSettings(me.branchId),
  ]);
  const initial: DocRequest[] = rows.map((r) => ({
    id: r._id, status: r.status, createdAt: r.createdAt.slice(0, 10), note: r.decisionNote,
    ...(r.kind === "slip" ? { type: "slip" as const, month: r.month ?? "" } : { type: "certificate" as const, kind: r.certKind ?? "work", purpose: r.purpose ?? "" }),
  }));
  // Months that can be requested: past months, not already open.
  const open = new Set(slips.map((s) => s.month));
  const now = new Date();
  const requestable = Array.from({ length: 12 }, (_, i) => {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1 - i, 1));
    return d.toISOString().slice(0, 7);
  }).filter((m) => !open.has(m) && m >= me.startDate.slice(0, 7));
  return (
    <>
      <PageHeader title="เอกสารของฉัน" subtitle="สลิปเงินเดือน และหนังสือรับรอง" />
      <DocumentsClient initialTab={tab === "certificate" ? "certificate" : "slip"} months={slips.map((s) => s.month)} requestable={requestable} requests={initial} branchName={me.branch?.name ?? ""} certificateTitles={{ work: docs.certificate.work.title, salary: docs.certificate.salary.title }} />
    </>
  );
}
