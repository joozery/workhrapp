import {
  generateAuthenticationOptions, generateRegistrationOptions,
  verifyAuthenticationResponse, verifyRegistrationResponse,
  type AuthenticationResponseJSON, type RegistrationResponseJSON,
} from "@simplewebauthn/server";
import { type NextRequest } from "next/server";
import {
  EMPLOYEE_SESSION, punchesFor, recordPunch, verifyEmployeeSession,
} from "@/lib/employee-activity-store";
import { collections, isDuplicateKey } from "@/lib/mongodb";
import { thaiWorkDate } from "@/lib/format";
import type { EmployeeActivity, EmployeeNotice } from "@/lib/employee-activity-types";

function webOrigin(request: NextRequest) {
  const origin = new URL(process.env.WORK_HR_ORIGIN || request.url);
  if (process.env.WORK_HR_ORIGIN && origin.protocol === "https:") return origin;
  return origin.origin === new URL(request.url).origin && origin.hostname === "localhost" ? origin : undefined;
}

async function credentialsFor(employee: string, rp: string) {
  const { passkeys } = await collections();
  const docs = await passkeys.find({ employee, rp }).toArray();
  return docs.map(({ _id, key, counter }) => ({ id: _id, key, counter }));
}

async function noticesFor(employee: string, punches: EmployeeActivity["punches"]) {
  const { leaves, requests, announcements } = await collections();
  const news = await announcements.find({}).sort({ createdAt: -1 }).limit(10).toArray();
  const [decidedLeaves, decidedRequests] = await Promise.all([
    leaves.find({ employee, status: { $ne: "pending" } }).sort({ decidedAt: -1 }).limit(30).toArray(),
    requests.find({ employee, status: { $ne: "pending" } }).sort({ decidedAt: -1 }).limit(30).toArray(),
  ]);
  const REQUEST_TITLE = { advance: "คำขอเบิกเงินล่วงหน้า", slip: "คำขอสลิปย้อนหลัง", certificate: "คำขอหนังสือรับรอง", ot: "คำขอ OT", punch: "คำขอแก้ไขเวลาลงเวลา" } as const;
  const verdict = (status: string) => (status === "approved" ? "ได้รับอนุมัติ" : "ไม่ได้รับอนุมัติ");
  const notices: Omit<EmployeeNotice, "read">[] = [
    ...decidedLeaves.map(leave => ({
      id: `lv-${leave._id}-${leave.status}`,
      title: `ใบลา${verdict(leave.status)}`,
      timestamp: leave.decidedAt ?? leave.createdAt,
      href: "/requests",
    })),
    ...decidedRequests.map(request => ({
      id: `rq-${request._id}-${request.status}`,
      title: `${REQUEST_TITLE[request.kind]}${verdict(request.status)}`,
      timestamp: request.decidedAt ?? request.createdAt,
      href: request.kind === "advance" || request.kind === "ot" ? "/requests" : "/documents",
    })),
  ];

  for (const a of news) notices.push({ id: `an-${a._id}`, title: `ข่าวสาร: ${a.title}`, timestamp: a.createdAt, href: "/home" });

  for (const punch of punches) {
    notices.push({ id: `in-${punch.date}`, title: "บันทึกเวลาเข้างานแล้ว", timestamp: punch.checkIn, href: "/attendance" });
    if (punch.checkOut) {
      notices.push({ id: `out-${punch.date}`, title: "บันทึกเวลาออกงานแล้ว", timestamp: punch.checkOut, href: "/attendance" });
    }
  }

  const { readNotices } = await collections();
  const read = new Set((await readNotices.find({ employee }).toArray()).map(row => row.id));
  return notices.toSorted((a, b) => b.timestamp.localeCompare(a.timestamp))
    .map(notice => ({ ...notice, read: read.has(notice.id) }));
}

async function state(employee?: string, rp?: string): Promise<EmployeeActivity> {
  const punches = employee ? await punchesFor(employee) : [];
  return {
    signedIn: Boolean(employee),
    hasPasskey: Boolean(employee && rp && (await credentialsFor(employee, rp)).length),
    today: thaiWorkDate(new Date()),
    punches,
    notices: employee ? await noticesFor(employee, punches) : [],
  };
}

function error(message: string, status = 400) {
  return Response.json({ error: message }, { status });
}

export async function GET(request: NextRequest) {
  const session = await verifyEmployeeSession(request.cookies.get(EMPLOYEE_SESSION)?.value);
  return Response.json(await state(session?.employee, webOrigin(request)?.hostname), {
    headers: { "Cache-Control": "private, no-store" },
  });
}

export async function POST(request: NextRequest) {
  const origin = webOrigin(request);
  if (!origin || request.headers.get("origin") !== origin.origin) {
    return error("กรุณาเปิดแอปผ่าน HTTPS หรือ localhost", 403);
  }

  const session = await verifyEmployeeSession(request.cookies.get(EMPLOYEE_SESSION)?.value);
  if (!session) return error("กรุณาเข้าสู่ระบบอีกครั้ง", 401);

  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object") return error("คำขอไม่ถูกต้อง");

  const { passkeys, challenges, readNotices } = await collections();
  const rpID = origin.hostname;
  if (body.action === "read-notices") {
    const currentNotices = await noticesFor(session.employee, await punchesFor(session.employee));
    const unread = currentNotices.filter(notice => !notice.read);
    if (unread.length) {
      await readNotices.bulkWrite(unread.map(notice => ({
        updateOne: {
          filter: { employee: session.employee, id: notice.id },
          update: { $setOnInsert: { employee: session.employee, id: notice.id } },
          upsert: true,
        },
      })), { ordered: false }).catch(error => {
        if (!isDuplicateKey(error)) throw error;
      });
    }
    return Response.json(await state(session.employee, rpID));
  }

  const ceremony: unknown = body.ceremony;
  if (ceremony !== "register" && ceremony !== "check-in" && ceremony !== "check-out") return error("คำขอไม่ถูกต้อง");

  if (body.action === "options") {
    const credentials = (await credentialsFor(session.employee, rpID)).map(({ id }) => ({ id }));
    if (ceremony !== "register" && !credentials.length) return error("กรุณาตั้งค่าการยืนยันตัวตนบนอุปกรณ์ก่อน");

    const { employees } = await collections();
    const employee = await employees.findOne({ _id: session.employee }, { projection: { code: 1, prefix: 1, firstName: 1, lastName: 1 } });
    if (!employee) return error("กรุณาเข้าสู่ระบบอีกครั้ง", 401);
    const options = ceremony === "register"
      ? await generateRegistrationOptions({
          rpName: "Work HR",
          rpID,
          userID: new TextEncoder().encode(employee._id),
          userName: employee.code,
          userDisplayName: `${employee.prefix}${employee.firstName} ${employee.lastName}`,
          attestationType: "none",
          excludeCredentials: credentials,
          authenticatorSelection: { authenticatorAttachment: "platform", residentKey: "preferred", userVerification: "required" },
        })
      : await generateAuthenticationOptions({ rpID, allowCredentials: credentials, userVerification: "required" });

    await challenges.insertOne({
      _id: options.challenge, session: session.id, ceremony, origin: origin.origin, expiresAt: new Date(Date.now() + 120_000),
    });

    return Response.json(options);
  }

  if (body.action !== "verify" || typeof body.challenge !== "string" || typeof body.response?.id !== "string") {
    return error("คำขอไม่ถูกต้อง");
  }

  // The TTL index sweeps expired challenges lazily, so check expiresAt here too.
  const challenge = await challenges.findOneAndDelete({
    _id: body.challenge, session: session.id, ceremony, origin: origin.origin, expiresAt: { $gt: new Date() },
  });

  if (!challenge) return error("รายการยืนยันตัวตนหมดอายุ กรุณาลองอีกครั้ง", 409);

  const expected = { expectedChallenge: body.challenge, expectedOrigin: origin.origin, expectedRPID: rpID, requireUserVerification: true };
  try {
    if (ceremony === "register") {
      const result = await verifyRegistrationResponse({ ...expected, response: body.response as RegistrationResponseJSON });
      if (!result.verified) return error("ตั้งค่าการยืนยันตัวตนไม่สำเร็จ");
      const { id, publicKey, counter } = result.registrationInfo.credential;
      await passkeys.insertOne({ _id: id, employee: session.employee, rp: rpID, key: Buffer.from(publicKey).toString("base64"), counter });
    } else {
      const saved = (await credentialsFor(session.employee, rpID)).find(credential => credential.id === body.response.id);
      if (!saved) return error("ไม่พบอุปกรณ์ที่ลงทะเบียนไว้");
      const result = await verifyAuthenticationResponse({
        ...expected,
        response: body.response as AuthenticationResponseJSON,
        credential: { id: saved.id, publicKey: Buffer.from(saved.key, "base64"), counter: saved.counter },
      });
      if (!result.verified) return error("ยืนยันตัวตนไม่สำเร็จ");
      // matchedCount, not modifiedCount: many authenticators always report counter 0.
      const { matchedCount } = await passkeys.updateOne(
        { _id: saved.id, counter: saved.counter },
        { $set: { counter: result.authenticationInfo.newCounter } },
      );
      if (matchedCount !== 1 || !(await recordPunch(session.employee, ceremony, new Date()))) {
        return error("ไม่สามารถลงเวลาซ้ำหรือออกงานก่อนเข้างานได้", 409);
      }
    }
  } catch {
    return error("ยืนยันตัวตนไม่สำเร็จ กรุณาลองอีกครั้ง");
  }

  return Response.json(await state(session.employee, rpID));
}
