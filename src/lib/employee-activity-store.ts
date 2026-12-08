import { io } from "next/cache";
import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { thaiWorkDate } from "./format";
import { collections, isDuplicateKey } from "./mongodb";
import type { Ceremony, Punch } from "./employee-activity-types";

export const EMPLOYEE_SESSION = "work_hr_employee";
export const SESSION_TTL = 60 * 60 * 8;

export function sessionHash(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

/** HMAC key for session cookies. Set WORK_HR_SESSION_SECRET in production (e.g. Vercel env vars). */
export function sessionSecret() {
  const secret = process.env.WORK_HR_SESSION_SECRET;
  if (secret && secret.length >= 32) return secret;
  return process.env.NODE_ENV === "production" ? undefined : "work-hr-dev-only-session-secret-change-me";
}

export const sessionConfigured = () => Boolean(sessionSecret());

const sign = (payload: string, secret: string) => createHmac("sha256", secret).update(payload).digest("base64url");

/**
 * Stateless session: the cookie carries the employee id and expiry, signed with the secret,
 * so login works without a writable database and across serverless instances.
 */
/** Short fingerprint of the password hash: a password change or reset invalidates every existing session. */
export const passwordTag = (passwordHash: string) => createHash("sha256").update(passwordHash).digest("base64url").slice(0, 12);

export function createEmployeeSession(employee: string, passwordHash: string, ttl: number = SESSION_TTL) {
  const secret = sessionSecret();
  if (!secret) throw new Error("WORK_HR_SESSION_SECRET is not set");
  const payload = Buffer.from(
    JSON.stringify({ e: employee, t: passwordTag(passwordHash), x: Date.now() + ttl * 1000, n: randomBytes(9).toString("base64url") }),
  ).toString("base64url");
  return `${payload}.${sign(payload, secret)}`;
}

export function findEmployeeSession(token: string | undefined) {
  const secret = sessionSecret();
  if (!token || !secret) return undefined;
  const [payload, signature] = token.split(".");
  if (!payload || !signature) return undefined;
  const expected = Buffer.from(sign(payload, secret));
  const given = Buffer.from(signature);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return undefined;
  try {
    const { e, t, x } = JSON.parse(Buffer.from(payload, "base64url").toString());
    if (typeof e !== "string" || typeof t !== "string" || typeof x !== "number" || x <= Date.now()) return undefined;
    return { id: sessionHash(token), employee: e, tag: t };
  } catch {
    return undefined;
  }
}

/** Signature check plus a DB check: the employee must still exist, be active and have the same password. */
export async function verifyEmployeeSession(token: string | undefined) {
  // Reads the clock (expiry) and the DB: keep this out of the prerendered static shell.
  await io();
  const session = findEmployeeSession(token);
  if (!session) return undefined;
  const { employees } = await collections();
  const doc = await employees.findOne({ _id: session.employee }, { projection: { active: 1, passwordHash: 1 } });
  if (!doc?.active || !doc.passwordHash || passwordTag(doc.passwordHash) !== session.tag) return undefined;
  return session;
}

export async function punchesFor(employee: string): Promise<Punch[]> {
  const { punches } = await collections();
  return punches.find({ employee }, { projection: { _id: 0, date: 1, checkIn: 1, checkOut: 1 } })
    .sort({ date: -1 }).limit(90).toArray();
}

export async function recordPunch(employee: string, ceremony: Exclude<Ceremony, "register">, now: Date) {
  const { punches } = await collections();
  const date = thaiWorkDate(now);
  const timestamp = now.toISOString();
  if (ceremony === "check-in") {
    try {
      const result = await punches.updateOne(
        { employee, date },
        { $setOnInsert: { employee, date, checkIn: timestamp, checkOut: null } },
        { upsert: true },
      );
      return result.upsertedCount === 1;
    } catch (error) {
      if (isDuplicateKey(error)) return false;
      throw error;
    }
  }
  const result = await punches.updateOne(
    { employee, date, checkOut: null, checkIn: { $lte: timestamp } },
    { $set: { checkOut: timestamp } },
  );
  return result.modifiedCount === 1;
}
