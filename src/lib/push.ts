import "server-only";
import { createSign, sign as cryptoSign } from "node:crypto";
import http2 from "node:http2";
import { collections } from "./mongodb";
import { decryptSecret } from "./secrets";

type Integrations = {
  fcm?: { projectId: string; credEnc: string };
  apns?: { keyId: string; teamId: string; bundleId: string; sandbox: boolean; keyEnc: string };
};

const b64u = (b: Buffer | string) => Buffer.from(b).toString("base64url");

/** ES256 JWT for APNs token auth (key from Apple Developer › Keys, a .p8 file). */
export function apnsJwt(pem: string, keyId: string, teamId: string) {
  const head = b64u(JSON.stringify({ alg: "ES256", kid: keyId }));
  const body = b64u(JSON.stringify({ iss: teamId, iat: Math.floor(Date.now() / 1000) }));
  const sig = cryptoSign("sha256", Buffer.from(`${head}.${body}`), { key: pem, dsaEncoding: "ieee-p1363" });
  return `${head}.${body}.${b64u(sig)}`;
}

function apnsSend(host: string, jwt: string, topic: string, token: string, payload: object): Promise<{ status: number; reason?: string }> {
  return new Promise((resolve) => {
    const client = http2.connect(`https://${host}`);
    client.on("error", () => resolve({ status: 0, reason: "connection" }));
    const req = client.request({ ":method": "POST", ":path": `/3/device/${token}`, authorization: `bearer ${jwt}`, "apns-topic": topic, "apns-push-type": "alert", "apns-priority": "10" });
    let data = "";
    let status = 0;
    req.on("response", (h) => { status = Number(h[":status"]); });
    req.on("data", (c) => { data += c; });
    req.on("end", () => { client.close(); let reason: string | undefined; try { reason = JSON.parse(data).reason; } catch { /* empty body on success */ } resolve({ status, reason }); });
    req.on("error", () => { client.close(); resolve({ status: 0, reason: "request" }); });
    req.setTimeout(15_000, () => { req.close(); client.close(); resolve({ status: 0, reason: "timeout" }); });
    req.end(JSON.stringify(payload));
  });
}

let fcmCache: { token: string; exp: number; email: string } | undefined;
async function fcmAccessToken(cred: { client_email: string; private_key: string }) {
  if (fcmCache && fcmCache.exp > Date.now() + 60_000 && fcmCache.email === cred.client_email) return fcmCache.token;
  const now = Math.floor(Date.now() / 1000);
  const head = b64u(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const body = b64u(JSON.stringify({ iss: cred.client_email, scope: "https://www.googleapis.com/auth/firebase.messaging", aud: "https://oauth2.googleapis.com/token", iat: now, exp: now + 3600 }));
  const sig = createSign("RSA-SHA256").update(`${head}.${body}`).sign(cred.private_key);
  const res = await fetch("https://oauth2.googleapis.com/token", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: `${head}.${body}.${b64u(sig)}` }), signal: AbortSignal.timeout(15_000) });
  const j = (await res.json()) as { access_token?: string; expires_in?: number };
  if (!j.access_token) throw new Error("FCM auth failed");
  fcmCache = { token: j.access_token, exp: Date.now() + (j.expires_in ?? 3600) * 1000, email: cred.client_email };
  return j.access_token;
}

/**
 * Sends a notification to every registered device of the given employees (or everyone). iOS goes straight to APNs,
 * Android through Firebase Cloud Messaging. Never throws: push is best-effort and must not break the action that triggered it.
 * Tokens the providers report as dead are removed.
 */
export async function sendPush(to: string[] | "all", title: string, body: string): Promise<{ sent: number; failed: number }> {
  const result = { sent: 0, failed: 0 };
  try {
    const cfg = ((await (await collections()).settings.findOne({ _id: "integrations" })) ?? {}) as Integrations;
    const { pushTokens } = await collections();
    const tokens = await pushTokens.find(to === "all" ? {} : { employee: { $in: to } }).limit(5000).toArray();
    if (tokens.length === 0) return result;
    const dead: string[] = [];

    const apnsKey = cfg.apns && decryptSecret(cfg.apns.keyEnc);
    const iosTokens = tokens.filter((t) => t.platform === "ios");
    if (cfg.apns && apnsKey && iosTokens.length) {
      const jwt = apnsJwt(apnsKey, cfg.apns.keyId, cfg.apns.teamId);
      const host = cfg.apns.sandbox ? "api.sandbox.push.apple.com" : "api.push.apple.com";
      for (const t of iosTokens) {
        const r = await apnsSend(host, jwt, cfg.apns.bundleId, t._id, { aps: { alert: { title, body }, sound: "default" } });
        if (r.status === 200) result.sent++; else { result.failed++; if (r.reason === "BadDeviceToken" || r.reason === "Unregistered" || r.status === 410) dead.push(t._id); }
      }
    }

    const fcmJson = cfg.fcm && decryptSecret(cfg.fcm.credEnc);
    const androidTokens = tokens.filter((t) => t.platform === "android");
    if (cfg.fcm && fcmJson && androidTokens.length) {
      const access = await fcmAccessToken(JSON.parse(fcmJson));
      for (const t of androidTokens) {
        const res = await fetch(`https://fcm.googleapis.com/v1/projects/${cfg.fcm.projectId}/messages:send`, { method: "POST", headers: { Authorization: `Bearer ${access}`, "Content-Type": "application/json" }, body: JSON.stringify({ message: { token: t._id, notification: { title, body } } }), signal: AbortSignal.timeout(15_000) });
        if (res.ok) result.sent++; else { result.failed++; if (res.status === 404 || res.status === 400) dead.push(t._id); }
      }
    }
    if (dead.length) await pushTokens.deleteMany({ _id: { $in: dead } });
  } catch (error) {
    console.error("push failed", error);
  }
  return result;
}
