import "server-only";
import { createCipheriv, createDecipheriv, randomBytes, scryptSync } from "node:crypto";

/**
 * Encrypts third-party API keys before they go into MongoDB (AES-256-GCM). Key material comes from INTEGRATIONS_SECRET,
 * falling back to DASHBOARD_SESSION_SECRET. Changing that secret makes stored keys unreadable (re-enter them).
 */
const key = () => {
  const secret = process.env.INTEGRATIONS_SECRET ?? process.env.DASHBOARD_SESSION_SECRET;
  if (!secret) throw new Error("INTEGRATIONS_SECRET (or DASHBOARD_SESSION_SECRET) is not set");
  return scryptSync(secret, "tyrespace-integrations-v1", 32);
};

export function encryptSecret(plain: string): string {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", key(), iv);
  const data = Buffer.concat([c.update(plain, "utf8"), c.final()]);
  return `v1.${iv.toString("base64url")}.${c.getAuthTag().toString("base64url")}.${data.toString("base64url")}`;
}

export function decryptSecret(stored: string | undefined): string | undefined {
  if (!stored) return undefined;
  try {
    const [v, iv, tag, data] = stored.split(".");
    if (v !== "v1") return undefined;
    const d = createDecipheriv("aes-256-gcm", key(), Buffer.from(iv, "base64url"));
    d.setAuthTag(Buffer.from(tag, "base64url"));
    return Buffer.concat([d.update(Buffer.from(data, "base64url")), d.final()]).toString("utf8");
  } catch {
    return undefined;
  }
}

/** "sk-ant-…abcd": enough to recognise a key without exposing it. */
export const maskSecret = (plain: string) => (plain.length <= 8 ? "••••" : `${plain.slice(0, 4)}…${plain.slice(-4)}`);
