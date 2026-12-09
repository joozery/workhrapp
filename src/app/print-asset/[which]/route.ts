import { requireEmployee } from "@/lib/current-employee";
import { getDocSettings } from "@/lib/doc-settings-db";
import { collections } from "@/lib/mongodb";
import { readFile, storageConfigured } from "@/lib/storage";

/** Letterhead logo / signature image, served from our own origin so the PDF export can draw it. Signed-in employees only. */
export async function GET(req: Request, { params }: { params: Promise<{ which: string }> }) {
  const { which } = await params;
  const employee = await requireEmployee();
  if (!storageConfigured()) return new Response("storage not configured", { status: 503 });
  const requestId = new URL(req.url).searchParams.get("request");
  let branchId = employee.branchId;
  if (requestId) {
    const { requests } = await collections();
    const approved = await requests.findOne({ _id: requestId, employee: employee._id, kind: "certificate", status: "approved" });
    if (!approved) return new Response("not found", { status: 404 });
    branchId = approved.docBranchId ?? employee.branchId;
  }
  const docs = await getDocSettings(branchId);
  const file = which === "logo" ? docs.logo : which === "signature" ? docs.signer.image : undefined;
  if (!file) return new Response("not found", { status: 404 });
  const { body, type } = await readFile(file.key);
  return new Response(body as BodyInit, { headers: { "Content-Type": type, "Cache-Control": "private, no-store" } });
}
