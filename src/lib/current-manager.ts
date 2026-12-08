import "server-only";
import { cache } from "react";
import { io } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { MANAGER_SESSION, MANAGER_TTL, createManagerSession, managerTag, readManagerSession } from "./manager-session";
import { collections } from "./mongodb";

export type CurrentManager = { id: string; name: string; role: "hr" | "executive" };

export async function setManagerCookie(userId: string, passwordHash: string) {
  (await cookies()).set(MANAGER_SESSION, createManagerSession(userId, passwordHash), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production" && (process.env.VERCEL === "1" || (process.env.WORK_HR_ORIGIN?.startsWith("https://") ?? false)),
    path: "/",
    maxAge: MANAGER_TTL,
  });
}

/** The signed-in HR / executive, re-checked against the DB so deleting the user or changing the password signs them out. */
export const getCurrentManager = cache(async (): Promise<CurrentManager | undefined> => {
  await io(); // reads the clock (expiry): keep it out of the prerendered static shell
  const session = readManagerSession((await cookies()).get(MANAGER_SESSION)?.value);
  if (!session) return undefined;
  const { users } = await collections();
  const user = await users.findOne({ _id: session.user });
  if (!user || managerTag(user.passwordHash) !== session.tag) return undefined;
  return { id: user._id, name: user.name, role: user.role };
}) ;

/** Use in every manager page and Server Action: hiding a link is not authorization. */
export async function requireManager() {
  const manager = await getCurrentManager();
  if (!manager) redirect("/");
  return manager;
}

/** Executives always see pay; HR only when an executive allows it (settings › permissions). */
export async function canSeePay(role: CurrentManager["role"]) {
  if (role === "executive") return true;
  const { settings } = await collections();
  return ((await settings.findOne({ _id: "permissions" })) as { hrSeesSalary?: boolean } | null)?.hrSeesSalary !== false;
}
