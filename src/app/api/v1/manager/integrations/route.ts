import { type NextRequest } from "next/server";
import { apiManager, fail, ok } from "@/lib/api-auth";
import { integrationAction, pushScannerView } from "@/lib/manager-integrations";

/** Push (FCM / APNs) and fingerprint-scanner settings, executives only. Secrets are write-only: the response carries identifiers, never keys. */
export async function GET(request: NextRequest) {
  const me = await apiManager(request);
  if (!me) return fail("กรุณาเข้าสู่ระบบใหม่", 401);
  if (me.role !== "executive") return fail("เฉพาะผู้บริหารเท่านั้น", 403);
  return ok({ ...(await pushScannerView()), origin: request.nextUrl.origin });
}

/** POST { action: saveFcm|removeFcm|saveApns|removeApns|addScanner|removeScanner, ... } */
export async function POST(request: NextRequest) {
  const me = await apiManager(request);
  if (!me) return fail("กรุณาเข้าสู่ระบบใหม่", 401);
  const b = await request.json().catch(() => ({}));
  const r = await integrationAction(me, b);
  return r.error ? fail(r.error, 409) : ok({ ...(await pushScannerView()), origin: request.nextUrl.origin, secret: r.secret ?? null });
}
