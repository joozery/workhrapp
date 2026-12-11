import "server-only";
import { randomUUID } from "node:crypto";
import { DeleteObjectCommand, GetObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

/**
 * Private file storage on any S3-compatible bucket (Cloudflare R2, AWS S3, ...).
 * Env: S3_ENDPOINT (R2: https://<account>.r2.cloudflarestorage.com; leave empty for AWS), S3_REGION (default "auto"),
 *      S3_ACCESS_KEY_ID, S3_SECRET_ACCESS_KEY, S3_BUCKET. The bucket must stay private: files are only handed out as short-lived signed links.
 * Keep this file identical in hrappwooyou and hrdashboard (src/lib/storage.ts).
 */
export type StoredFile = { key: string; name: string; type: string; size: number };

/** Vercel rejects request bodies over 4.5 MB, so uploads through a server action must stay below that. */
export const MAX_UPLOAD_BYTES = 4 * 1024 * 1024;
const TYPES: Record<string, { ext: string; sniff: (b: Uint8Array) => boolean }> = {
  "image/jpeg": { ext: "jpg", sniff: (b) => b[0] === 0xff && b[1] === 0xd8 },
  "image/png": { ext: "png", sniff: (b) => b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47 },
  "image/webp": { ext: "webp", sniff: (b) => b[0] === 0x52 && b[1] === 0x49 && b[8] === 0x57 && b[9] === 0x45 },
  "application/pdf": { ext: "pdf", sniff: (b) => b[0] === 0x25 && b[1] === 0x50 && b[2] === 0x44 && b[3] === 0x46 },
};

export const storageConfigured = () => Boolean(process.env.S3_ACCESS_KEY_ID && process.env.S3_SECRET_ACCESS_KEY && process.env.S3_BUCKET);

let client: S3Client | undefined;
const s3 = () =>
  (client ??= new S3Client({
    region: process.env.S3_REGION || "auto",
    ...(process.env.S3_ENDPOINT ? { endpoint: process.env.S3_ENDPOINT } : {}),
    credentials: { accessKeyId: process.env.S3_ACCESS_KEY_ID!, secretAccessKey: process.env.S3_SECRET_ACCESS_KEY! },
  }));

/** Validate (type, size, real file signature) and store. Throws an Error with a Thai message the UI can show. */
export async function uploadFile(folder: string, file: File): Promise<StoredFile> {
  if (!storageConfigured()) throw new Error("ยังไม่ได้ตั้งค่าที่เก็บไฟล์ในระบบ กรุณาติดต่อผู้ดูแล");
  if (file.size === 0) throw new Error("ไฟล์ว่างเปล่า");
  if (file.size > MAX_UPLOAD_BYTES) throw new Error("ไฟล์ใหญ่เกิน 4 MB");
  const body = new Uint8Array(await file.arrayBuffer());
  // Mobile clients often send application/octet-stream, so decide the type from the file's own signature.
  const mime = Object.keys(TYPES).find((t) => TYPES[t].sniff(body));
  if (!mime) throw new Error("รองรับเฉพาะไฟล์ JPG, PNG, WebP หรือ PDF");
  const rule = TYPES[mime];
  const key = `${folder.replace(/[^a-zA-Z0-9/_-]/g, "")}/${randomUUID()}.${rule.ext}`;
  await s3().send(new PutObjectCommand({ Bucket: process.env.S3_BUCKET, Key: key, Body: body, ContentType: mime }));
  return { key, name: file.name.slice(0, 120), type: mime, size: file.size };
}

/** Raw bytes of an object, for serving small images (letterhead, signature) from our own origin. */
export async function readFile(key: string): Promise<{ body: Uint8Array; type: string }> {
  const out = await s3().send(new GetObjectCommand({ Bucket: process.env.S3_BUCKET, Key: key }));
  return { body: await out.Body!.transformToByteArray(), type: out.ContentType ?? "application/octet-stream" };
}

/** Remove an object (e.g. a document HR deleted). */
export const deleteFile = (key: string) => s3().send(new DeleteObjectCommand({ Bucket: process.env.S3_BUCKET, Key: key }));

/** A link that works for one minute. Check the viewer's permission before calling this. */
export const signedUrl = (file: Pick<StoredFile, "key" | "name">) =>
  getSignedUrl(s3(), new GetObjectCommand({
    Bucket: process.env.S3_BUCKET,
    Key: file.key,
    ResponseContentDisposition: `inline; filename*=UTF-8''${encodeURIComponent(file.name)}`,
  }), { expiresIn: 60 });
