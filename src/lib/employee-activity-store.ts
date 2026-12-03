import { createHash, randomBytes } from "node:crypto";
import { mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { thaiWorkDate } from "./format";
import type { Ceremony, Punch } from "./employee-activity-types";

export const EMPLOYEE_SESSION = "work_hr_employee";
export const SESSION_TTL = 60 * 60 * 8;
let database: DatabaseSync | undefined;

export function activityDb() {
  if (database) return database;
  const directory = resolve(/* turbopackIgnore: true */ process.env.WORK_HR_DATA_DIR ?? ".work-hr");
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

export function createEmployeeSession(employee: string) {
  const token = randomBytes(32).toString("base64url");
  const db = activityDb();
  db.prepare("DELETE FROM sessions WHERE expires <= ?").run(Date.now());
  db.prepare("INSERT INTO sessions VALUES (?, ?, ?)").run(sessionHash(token), employee, Date.now() + SESSION_TTL * 1000);
  return token;
}

export function findEmployeeSession(token: string | undefined) {
  if (!token) return undefined;
  const session = sessionHash(token);
  const result = activityDb().prepare("SELECT employee FROM sessions WHERE id = ? AND expires > ?").get(session, Date.now());
  return typeof result?.employee === "string" ? { id: session, employee: result.employee } : undefined;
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
