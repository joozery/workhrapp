import "server-only";
import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { sessionSecret } from "./employee-activity-store";

export const MANAGER_SESSION = "work_hr_manager";
export const MANAGER_TTL = 60 * 60 * 8;

const sign = (payload: string, secret: string) => createHmac("sha256", secret).update(`mgr.${payload}`).digest("base64url");
const tagOf = (passwordHash: string) => createHash("sha256").update(passwordHash).digest("base64url").slice(0, 12);

/** Stateless signed cookie for HR / executive accounts. The "mgr." prefix keeps it from ever validating as an employee cookie. */
export function createManagerSession(userId: string, passwordHash: string, ttlSeconds = MANAGER_TTL) {
  const secret = sessionSecret();
  if (!secret) throw new Error("WORK_HR_SESSION_SECRET is not set");
  const payload = Buffer.from(JSON.stringify({ u: userId, t: tagOf(passwordHash), x: Date.now() + ttlSeconds * 1000, n: randomBytes(6).toString("base64url") })).toString("base64url");
  return `${payload}.${sign(payload, secret)}`;
}

export function readManagerSession(token: string | undefined) {
  const secret = sessionSecret();
  if (!token || !secret) return undefined;
  const [payload, signature] = token.split(".");
  if (!payload || !signature) return undefined;
  const expected = Buffer.from(sign(payload, secret));
  const given = Buffer.from(signature);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return undefined;
  try {
    const { u, t, x } = JSON.parse(Buffer.from(payload, "base64url").toString());
    if (typeof u !== "string" || typeof t !== "string" || typeof x !== "number" || x <= Date.now()) return undefined;
    return { user: u, tag: t };
  } catch {
    return undefined;
  }
}

export const managerTag = tagOf;
