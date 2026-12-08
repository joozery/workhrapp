import "server-only";
import { randomBytes } from "node:crypto";
import { mongo } from "./mongodb";

/** Appends to the shared `auditLogs` collection (read by the dashboard's executive-only audit page). Never throws. */
export async function appAudit(me: { code: string; firstName: string; lastName: string }, action: string, target?: string, detail?: string) {
  try {
    const db = await mongo();
    await db.collection<{ _id: string; [k: string]: unknown }>("auditLogs").insertOne({
      _id: `${Date.now().toString(36)}${randomBytes(3).toString("hex")}`,
      at: new Date().toISOString(),
      userId: `emp:${me.code}`,
      userName: `${me.firstName} ${me.lastName}`,
      action,
      ...(target ? { target: target.slice(0, 120) } : {}),
      ...(detail ? { detail: detail.slice(0, 300) } : {}),
    });
  } catch (error) {
    console.error("audit log failed", error);
  }
}
