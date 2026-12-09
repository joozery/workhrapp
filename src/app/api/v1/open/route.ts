import { type NextRequest, NextResponse } from "next/server";
import { setEmployeeCookie } from "@/lib/current-employee";
import { verifyEmployeeSession } from "@/lib/employee-activity-store";
import { collections } from "@/lib/mongodb";

const ALLOWED = /^\/print\/(slip\/\d{4}-\d{2}|certificate\/(work|salary))$/;

/** Exchanges the short-lived token from /web-link for a normal session cookie, then redirects to the document. */
export async function GET(request: NextRequest) {
  const path = request.nextUrl.searchParams.get("p") ?? "";
  const session = await verifyEmployeeSession(request.nextUrl.searchParams.get("t") ?? undefined);
  if (!session || !ALLOWED.test(path)) return new NextResponse("link expired", { status: 401 });
  const { employees } = await collections();
  const doc = await employees.findOne({ _id: session.employee }, { projection: { passwordHash: 1 } });
  if (!doc?.passwordHash) return new NextResponse("link expired", { status: 401 });
  await setEmployeeCookie(session.employee, doc.passwordHash);
  return NextResponse.redirect(new URL(path, request.url));
}
