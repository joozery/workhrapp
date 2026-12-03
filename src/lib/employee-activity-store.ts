import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { thaiWorkDate } from "./format";
import type { Ceremony, Punch } from "./employee-activity-types";

export const EMPLOYEE_SESSION = "work_hr_employee";
export const SESSION_TTL = 60 * 60 * 8;
let database: DatabaseSync | undefined;

export function activityDb() {
  if (database) return database;
  // Serverless hosts (Vercel) only allow writes under /tmp. Data there is per-instance and
  // is lost on cold start, so it's only good for demos: use a hosted database for real use.
  const fallback = process.env.VERCEL ? resolve(tmpdir(), "work-hr") : ".work-hr";
  const directory = resolve(/* turbopackIgnore: true */ process.env.WORK_HR_DATA_DIR ?? fallback);
  mkdirSync(directory, { recursive: true, mode: 0o700 });
  const db = new DatabaseSync(resolve(directory, "employee.sqlite"));
  db.exec(`
    PRAGMA busy_timeout = 5000;
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS sessions (id TEXT PRIMARY KEY, employee TEXT NOT NULL, expires INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS challenges (
      value TEXT PRIMARY KEY, session TEXT NOT NULL, ceremony TEXT NOT NULL, origin TEXT NOT NULL, expires INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS passkeys (
      id TEXT PRIMARY KEY, employee TEXT NOT NULL, rp TEXT NOT NULL, key TEXT NOT NULL, counter INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS punches (
      employee TEXT NOT NULL, date TEXT NOT NULL, checkIn TEXT NOT NULL, checkOut TEXT,
      PRIMARY KEY (employee, date)
    );
    CREATE TABLE IF NOT EXISTS read_notices (
      employee TEXT NOT NULL, id TEXT NOT NULL, PRIMARY KEY (employee, id)
    );
  `);
  database = db;
  return db;
}

export function sessionHash(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

/** HMAC key for session cookies. Set WORK_HR_SESSION_SECRET in production (e.g. Vercel env vars). */
function sessionSecret() {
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
export function createEmployeeSession(employee: string) {
  const secret = sessionSecret();
  if (!secret) throw new Error("WORK_HR_SESSION_SECRET is not set");
  const payload = Buffer.from(
    JSON.stringify({ e: employee, x: Date.now() + SESSION_TTL * 1000, n: randomBytes(9).toString("base64url") }),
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
    const { e, x } = JSON.parse(Buffer.from(payload, "base64url").toString());
    if (typeof e !== "string" || typeof x !== "number" || x <= Date.now()) return undefined;
    return { id: sessionHash(token), employee: e };
  } catch {
    return undefined;
  }
}

export function punchesFor(employee: string) {
  return activityDb().prepare("SELECT date, checkIn, checkOut FROM punches WHERE employee = ? ORDER BY date DESC LIMIT 90").all(employee) as Punch[];
}

export function recordPunch(employee: string, ceremony: Exclude<Ceremony, "register">, now: Date) {
  const db = activityDb();
  const date = thaiWorkDate(now);
  const timestamp = now.toISOString();
  const result = ceremony === "check-in"
    ? db.prepare("INSERT INTO punches (employee, date, checkIn) VALUES (?, ?, ?) ON CONFLICT DO NOTHING")
      .run(employee, date, timestamp)
    : db.prepare("UPDATE punches SET checkOut = ? WHERE employee = ? AND date = ? AND checkOut IS NULL AND checkIn <= ?")
      .run(timestamp, employee, date, timestamp);
  return result.changes === 1;
}
