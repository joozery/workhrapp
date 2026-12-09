"use server";

import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { managerAudit } from "@/lib/audit";
import { requireManager } from "@/lib/current-manager";
import { collections } from "@/lib/mongodb";
import { sendPush } from "@/lib/push";
import { decideLeaveAs, decideRequestAs, reviewTaskAs, type Decision } from "@/lib/manager-decisions";

const refresh = () => revalidatePath("/m", "layout");

export async function decideLeave(id: string, decision: Decision, note: string): Promise<string> {
  const err = await decideLeaveAs(await requireManager(), id, decision, note);
  refresh();
  return err;
}

export async function decideRequest(id: string, decision: Decision, note: string): Promise<string> {
  const err = await decideRequestAs(await requireManager(), id, decision, note);
  refresh();
  return err;
}

export async function reviewTask(id: string, decision: Decision, note: string): Promise<string> {
  const err = await reviewTaskAs(await requireManager(), id, decision, note);
  refresh();
  return err;
}

export async function postAnnouncement(title: string, body: string): Promise<string> {
  const me = await requireManager();
  const t = title.trim(), b = body.trim().slice(0, 2000);
  if (!t || t.length > 100) return "กรุณาระบุหัวข้อ (ไม่เกิน 100 ตัวอักษร)";
  if (!b) return "กรุณาระบุรายละเอียด";
  const { announcements } = await collections();
  await announcements.insertOne({ _id: `a${Date.now().toString(36)}${randomBytes(3).toString("hex")}`, title: t, body: b, createdBy: me.id, createdAt: new Date().toISOString() });
  await sendPush("all", `ข่าวสาร: ${t}`, b.slice(0, 120));
  await managerAudit(me, "announcement.create", t, "แอปมือถือ");
  refresh();
  return "";
}

export async function deleteAnnouncement(id: string): Promise<string> {
  const me = await requireManager();
  const { announcements } = await collections();
  const r = await announcements.deleteOne({ _id: id });
  if (!r.deletedCount) return "ไม่พบข่าวนี้";
  await managerAudit(me, "announcement.delete", id, "แอปมือถือ");
  refresh();
  return "";
}
