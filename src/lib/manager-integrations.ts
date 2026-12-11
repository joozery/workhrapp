import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { managerAudit } from "./audit";
import { collections } from "./mongodb";
import { encryptSecret } from "./secrets";

type Me = { id: string; name: string; role: "hr" | "executive" };
type Doc = {
  fcm?: { projectId: string; clientEmail: string; updatedAt: string };
  apns?: { keyId: string; teamId: string; bundleId: string; sandbox: boolean; updatedAt: string };
  scanners?: { id: string; name: string; secretHash: string; createdAt: string; lastSeen?: string }[];
};
const EXEC = "เฉพาะผู้บริหารเท่านั้น";

async function doc(): Promise<Doc> {
  const { settings } = await collections();
  return ((await settings.findOne({ _id: "integrations" })) as Doc | null) ?? {};
}
async function patch(set: Record<string, unknown>, unset?: Record<string, "">) {
  const { settings } = await collections();
  await settings.updateOne({ _id: "integrations" }, { $set: set, ...(unset ? { $unset: unset } : {}) }, { upsert: true });
}

/** Push + scanner status for the settings screen (no secrets). */
export async function pushScannerView() {
  const d = await doc();
  return {
    fcm: d.fcm ? { projectId: d.fcm.projectId, clientEmail: d.fcm.clientEmail } : null,
    apns: d.apns ? { keyId: d.apns.keyId, teamId: d.apns.teamId, bundleId: d.apns.bundleId, sandbox: d.apns.sandbox } : null,
    scanners: (d.scanners ?? []).map((s) => ({ id: s.id, name: s.name, lastSeen: s.lastSeen ?? null })),
  };
}

export async function integrationAction(me: Me, b: Record<string, unknown>): Promise<{ error: string; secret?: string }> {
  if (me.role !== "executive") return { error: EXEC };
  const act = String(b.action ?? "");
  if (act === "saveFcm") {
    let p: { project_id?: string; client_email?: string; private_key?: string };
    try { p = JSON.parse(String(b.json ?? "")); } catch { return { error: "ไฟล์ JSON ไม่ถูกต้อง" }; }
    if (!p.project_id || !p.client_email || !p.private_key?.includes("PRIVATE KEY")) return { error: "ไม่ใช่ไฟล์ service account ของ Firebase" };
    await patch({ fcm: { projectId: p.project_id, clientEmail: p.client_email, credEnc: encryptSecret(String(b.json)), updatedAt: new Date().toISOString() } });
    await managerAudit(me, "integration.save", "fcm", `${p.project_id} · แอปมือถือ`);
    return { error: "" };
  }
  if (act === "removeFcm") { await patch({}, { fcm: "" }); await managerAudit(me, "integration.remove", "fcm", "แอปมือถือ"); return { error: "" }; }
  if (act === "saveApns") {
    const p8 = String(b.p8 ?? ""), keyId = String(b.keyId ?? "").trim(), teamId = String(b.teamId ?? "").trim(), bundleId = String(b.bundleId ?? "").trim();
    if (!p8.includes("PRIVATE KEY")) return { error: "ไฟล์ .p8 ไม่ถูกต้อง (ต้องมี -----BEGIN PRIVATE KEY-----)" };
    if (!/^[A-Z0-9]{10}$/.test(keyId) || !/^[A-Z0-9]{10}$/.test(teamId)) return { error: "Key ID และ Team ID ต้องเป็นตัวอักษร/ตัวเลข 10 หลัก" };
    if (!/^[\w.-]{3,100}$/.test(bundleId)) return { error: "Bundle ID ไม่ถูกต้อง" };
    await patch({ apns: { keyId, teamId, bundleId, sandbox: Boolean(b.sandbox), keyEnc: encryptSecret(p8.trim()), updatedAt: new Date().toISOString() } });
    await managerAudit(me, "integration.save", "apns", `${bundleId} · แอปมือถือ`);
    return { error: "" };
  }
  if (act === "removeApns") { await patch({}, { apns: "" }); await managerAudit(me, "integration.remove", "apns", "แอปมือถือ"); return { error: "" }; }
  if (act === "addScanner") {
    const name = String(b.name ?? "").trim().slice(0, 60);
    if (!name) return { error: "กรุณาตั้งชื่อเครื่อง เช่น เครื่องสแกนสาขาลาดพร้าว" };
    const d = await doc();
    if ((d.scanners?.length ?? 0) >= 20) return { error: "เพิ่มเครื่องได้สูงสุด 20 เครื่อง" };
    const id = `sc${randomBytes(4).toString("hex")}`, secret = randomBytes(24).toString("base64url");
    await patch({ scanners: [...(d.scanners ?? []), { id, name, secretHash: createHash("sha256").update(secret).digest("hex"), createdAt: new Date().toISOString() }] });
    await managerAudit(me, "integration.save", `scanner:${id}`, `${name} · แอปมือถือ`);
    return { error: "", secret };
  }
  if (act === "removeScanner") {
    const id = String(b.id ?? "");
    const d = await doc();
    await patch({ scanners: (d.scanners ?? []).filter((s) => s.id !== id) });
    await managerAudit(me, "integration.remove", `scanner:${id}`, "แอปมือถือ");
    return { error: "" };
  }
  return { error: "ข้อมูลไม่ถูกต้อง" };
}
