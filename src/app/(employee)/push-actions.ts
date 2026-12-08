"use server";

import { requireEmployee } from "@/lib/current-employee";
import { collections } from "@/lib/mongodb";

/** Remembers this device for the signed-in employee. A token belongs to one employee at a time (last login wins). */
export async function savePushToken(token: string, platform: "ios" | "android"): Promise<void> {
  const me = await requireEmployee();
  if (typeof token !== "string" || token.length < 20 || token.length > 4096 || (platform !== "ios" && platform !== "android")) return;
  const { pushTokens } = await collections();
  await pushTokens.updateOne({ _id: token }, { $set: { employee: me._id, platform, updatedAt: new Date().toISOString() } }, { upsert: true });
}
