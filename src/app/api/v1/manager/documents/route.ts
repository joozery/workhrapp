import { type NextRequest } from "next/server";
import { apiManager, fail, ok } from "@/lib/api-auth";
import { documentSettingsId } from "@/lib/doc-settings";
import { getDocSettings } from "@/lib/doc-settings-db";
import { resetDocumentsAs, saveDocumentsAs } from "@/lib/manager-docs-ops";
import { collections } from "@/lib/mongodb";

/** GET ?branch= → the letterhead / signer / wording for the central template or one branch (falls back to central), plus branch list. */
export async function GET(request: NextRequest) {
  if (!(await apiManager(request))) return fail("กรุณาเข้าสู่ระบบใหม่", 401);
  const { branches, settings } = await collections();
  const branchRows = await branches.find({}, { projection: { _id: 1, name: 1 } }).sort({ name: 1 }).toArray();
  const sel = request.nextUrl.searchParams.get("branch") ?? "";
  const branchId = branchRows.some((b) => b._id === sel) ? sel : "";
  const [d, override] = await Promise.all([getDocSettings(branchId), branchId ? settings.findOne({ _id: documentSettingsId(branchId) }, { projection: { _id: 1 } }) : Promise.resolve(null)]);
  return ok({
    branchId, hasOverride: Boolean(override), branches: branchRows.map((b) => ({ id: b._id, name: b.name })),
    company: d.company, signer: { name: d.signer.name, title: d.signer.title, hasImage: Boolean(d.signer.image), v: d.signer.image?.key.slice(-6) ?? "" },
    logo: { has: Boolean(d.logo), v: d.logo?.key.slice(-6) ?? "" },
    certificate: d.certificate, slip: d.slip,
  });
}

/** POST multipart: branchId?, companyName, companyAddress, taxId, phone, signerName, signerTitle, certWork/SalaryTitle/Body, slipTitle, slipFooter, receiverLabel, payerLabel, logoFile?, signatureFile?, removeLogo?, removeSignature? */
export async function POST(request: NextRequest) {
  const me = await apiManager(request);
  if (!me) return fail("กรุณาเข้าสู่ระบบใหม่", 401);
  const f = await request.formData().catch(() => undefined);
  if (!f) return fail("ข้อมูลไม่ถูกต้อง");
  const error = await saveDocumentsAs(me, f, "แอป Flutter");
  return error ? fail(error, 409) : ok({ ok: true });
}

/** DELETE ?branch= → branch back to the central template; without branch: central back to built-in defaults. */
export async function DELETE(request: NextRequest) {
  const me = await apiManager(request);
  if (!me) return fail("กรุณาเข้าสู่ระบบใหม่", 401);
  const error = await resetDocumentsAs(me, request.nextUrl.searchParams.get("branch") ?? "", "แอป Flutter");
  return error ? fail(error, 409) : ok({ ok: true });
}
