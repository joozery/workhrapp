import { MongoClient, type Db } from "mongodb";

export type PunchDoc = { employee: string; date: string; checkIn: string; checkOut: string | null };
/** _id is the WebAuthn credential id. */
export type PasskeyDoc = { _id: string; employee: string; rp: string; key: string; counter: number };
/** _id is the challenge value; removed automatically by a TTL index after expiresAt. */
export type ChallengeDoc = { _id: string; session: string; ceremony: string; origin: string; expiresAt: Date };
export type ReadNoticeDoc = { employee: string; id: string };

// Reuse one client per server instance (and across dev hot reloads).
const cache = globalThis as typeof globalThis & { workHrMongo?: Promise<Db> };

async function connect() {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error("MONGODB_URI is not set");
  const client = new MongoClient(uri, { appName: "work-hr" });
  await client.connect();
  const db = client.db(process.env.MONGODB_DB ?? "workhr");
  await Promise.all([
    db.collection<PunchDoc>("punches").createIndex({ employee: 1, date: -1 }, { unique: true }),
    db.collection<PasskeyDoc>("passkeys").createIndex({ employee: 1, rp: 1 }),
    db.collection<ChallengeDoc>("challenges").createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
    db.collection<ReadNoticeDoc>("readNotices").createIndex({ employee: 1, id: 1 }, { unique: true }),
  ]);
  return db;
}

export function mongo() {
  cache.workHrMongo ??= connect().catch((error) => {
    cache.workHrMongo = undefined; // let the next request retry
    throw error;
  });
  return cache.workHrMongo;
}

export async function collections() {
  const db = await mongo();
  return {
    punches: db.collection<PunchDoc>("punches"),
    passkeys: db.collection<PasskeyDoc>("passkeys"),
    challenges: db.collection<ChallengeDoc>("challenges"),
    readNotices: db.collection<ReadNoticeDoc>("readNotices"),
  };
}

/** Duplicate key: a concurrent insert of the same unique key won. */
export const isDuplicateKey = (error: unknown) =>
  typeof error === "object" && error !== null && (error as { code?: unknown }).code === 11000;
