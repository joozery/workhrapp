import {
  generateAuthenticationOptions, generateRegistrationOptions,
  verifyAuthenticationResponse, verifyRegistrationResponse,
  type AuthenticationResponseJSON, type RegistrationResponseJSON,
} from "@simplewebauthn/server";
import { type NextRequest } from "next/server";
import {
  activityDb, EMPLOYEE_SESSION, findEmployeeSession, punchesFor, recordPunch,
} from "@/lib/employee-activity-store";
import { thaiWorkDate } from "@/lib/format";
import type { EmployeeActivity, EmployeeNotice } from "@/lib/employee-activity-types";
import { docRequests, fullName, getEmployee } from "@/lib/mock";

function webOrigin(request: NextRequest) {
  const origin = new URL(process.env.WORK_HR_ORIGIN ?? request.url);
  if (process.env.WORK_HR_ORIGIN && origin.protocol === "https:") return origin;
  return origin.origin === new URL(request.url).origin && origin.hostname === "localhost" ? origin : undefined;
}

function credentialsFor(employee: string, rp: string) {
  return activityDb().prepare("SELECT id, key, counter FROM passkeys WHERE employee = ? AND rp = ?")
    .all(employee, rp) as Array<{ id: string; key: string; counter: number }>;
}

function noticesFor(employee: string, punches: EmployeeActivity["punches"]) {
  const notices: Omit<EmployeeNotice, "read">[] = docRequests
    .filter(request => request.employeeId === employee && request.status !== "pending")
    .map(request => ({
      id: request.id,
      title: request.status === "approved" ? "คำขอเอกสารได้รับอนุมัติ" : "คำขอเอกสารไม่ได้รับอนุมัติ",
      timestamp: request.createdAt,
      href: "/documents",
    }));

  for (const punch of punches) {
    notices.push({ id: `in-${punch.date}`, title: "บันทึกเวลาเข้างานแล้ว", timestamp: punch.checkIn, href: "/attendance" });
    if (punch.checkOut) {
      notices.push({ id: `out-${punch.date}`, title: "บันทึกเวลาออกงานแล้ว", timestamp: punch.checkOut, href: "/attendance" });
    }
  }

  const read = new Set(activityDb().prepare("SELECT id FROM read_notices WHERE employee = ?").all(employee).map(row => row.id));
  return notices.toSorted((a, b) => b.timestamp.localeCompare(a.timestamp))
    .map(notice => ({ ...notice, read: read.has(notice.id) }));
}

function state(employee?: string, rp?: string): EmployeeActivity {
  const punches = employee ? punchesFor(employee) : [];
  return {
    signedIn: Boolean(employee),
    hasPasskey: Boolean(employee && rp && credentialsFor(employee, rp).length),
    today: thaiWorkDate(new Date()),
    punches,
    notices: employee ? noticesFor(employee, punches) : [],
  };
}

function error(message: string, status = 400) {
  return Response.json({ error: message }, { status });
}

export function GET(request: NextRequest) {
  const session = findEmployeeSession(request.cookies.get(EMPLOYEE_SESSION)?.value);
  return Response.json(state(session?.employee, webOrigin(request)?.hostname), {
    headers: { "Cache-Control": "private, no-store" },
  });
}

export async function POST(request: NextRequest) {
  const origin = webOrigin(request);
  if (!origin || request.headers.get("origin") !== origin.origin) {
    return error("กรุณาเปิดแอปผ่าน HTTPS หรือ localhost", 403);
  }

  const session = findEmployeeSession(request.cookies.get(EMPLOYEE_SESSION)?.value);
  if (!session) return error("กรุณาเข้าสู่ระบบอีกครั้ง", 401);

  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object") return error("คำขอไม่ถูกต้อง");

  const db = activityDb();
  const rpID = origin.hostname;
  if (body.action === "read-notices") {
    const currentNotices = noticesFor(session.employee, punchesFor(session.employee));
    const markRead = db.prepare("INSERT INTO read_notices VALUES (?, ?) ON CONFLICT DO NOTHING");
    for (const notice of currentNotices) {
      if (!notice.read) markRead.run(session.employee, notice.id);
    }
    return Response.json(state(session.employee, rpID));
  }

  const ceremony: unknown = body.ceremony;
  if (ceremony !== "register" && ceremony !== "check-in" && ceremony !== "check-out") return error("คำขอไม่ถูกต้อง");

  if (body.action === "options") {
    const credentials = credentialsFor(session.employee, rpID).map(({ id }) => ({ id }));
    if (ceremony !== "register" && !credentials.length) return error("กรุณาตั้งค่าการยืนยันตัวตนบนอุปกรณ์ก่อน");

    const employee = getEmployee(session.employee);
    const options = ceremony === "register"
      ? await generateRegistrationOptions({
          rpName: "Work HR",
          rpID,
          userID: new TextEncoder().encode(employee.id),
          userName: employee.code,
          userDisplayName: fullName(employee),
          attestationType: "none",
          excludeCredentials: credentials,
          authenticatorSelection: { authenticatorAttachment: "platform", residentKey: "preferred", userVerification: "required" },
        })
      : await generateAuthenticationOptions({ rpID, allowCredentials: credentials, userVerification: "required" });

    db.prepare("DELETE FROM challenges WHERE expires <= ?").run(Date.now());
    db.prepare("INSERT INTO challenges VALUES (?, ?, ?, ?, ?)")
      .run(options.challenge, session.id, ceremony, origin.origin, Date.now() + 120_000);

    return Response.json(options);
  }

  if (body.action !== "verify" || typeof body.challenge !== "string" || typeof body.response?.id !== "string") {
    return error("คำขอไม่ถูกต้อง");
  }

  const challenge = db.prepare(
    "DELETE FROM challenges WHERE value = ? AND session = ? AND ceremony = ? AND origin = ? AND expires > ? RETURNING value",
  ).get(body.challenge, session.id, ceremony, origin.origin, Date.now());

  if (!challenge) return error("รายการยืนยันตัวตนหมดอายุ กรุณาลองอีกครั้ง", 409);

  const expected = { expectedChallenge: body.challenge, expectedOrigin: origin.origin, expectedRPID: rpID, requireUserVerification: true };
  try {
    if (ceremony === "register") {
      const result = await verifyRegistrationResponse({ ...expected, response: body.response as RegistrationResponseJSON });
      if (!result.verified) return error("ตั้งค่าการยืนยันตัวตนไม่สำเร็จ");
      const { id, publicKey, counter } = result.registrationInfo.credential;
      db.prepare("INSERT INTO passkeys VALUES (?, ?, ?, ?, ?)").run(id, session.employee, rpID, Buffer.from(publicKey).toString("base64"), counter);
    } else {
      const saved = credentialsFor(session.employee, rpID).find(credential => credential.id === body.response.id);
      if (!saved) return error("ไม่พบอุปกรณ์ที่ลงทะเบียนไว้");
      const result = await verifyAuthenticationResponse({
        ...expected,
        response: body.response as AuthenticationResponseJSON,
        credential: { id: saved.id, publicKey: Buffer.from(saved.key, "base64"), counter: saved.counter },
      });
      if (!result.verified) return error("ยืนยันตัวตนไม่สำเร็จ");
      const { changes } = db.prepare("UPDATE passkeys SET counter = ? WHERE id = ? AND counter = ?")
        .run(result.authenticationInfo.newCounter, saved.id, saved.counter);
      if (changes !== 1 || !recordPunch(session.employee, ceremony, new Date())) {
        return error("ไม่สามารถลงเวลาซ้ำหรือออกงานก่อนเข้างานได้", 409);
      }
    }
  } catch {
    return error("ยืนยันตัวตนไม่สำเร็จ กรุณาลองอีกครั้ง");
  }

  return Response.json(state(session.employee, rpID));
}
