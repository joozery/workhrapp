import { collections } from "@/lib/mongodb";

export const dynamic = "force-dynamic";

/** Temporary diagnostic: reports which env vars exist (booleans only) and whether MongoDB answers. */
export async function GET() {
  const env = Object.fromEntries(["MONGODB_URI", "MONGODB_DB", "WORK_HR_SESSION_SECRET", "S3_BUCKET"].map((k) => [k, Boolean(process.env[k])]));
  try {
    const { employees } = await collections();
    return Response.json({ env, db: "ok", employees: await employees.countDocuments({}, { maxTimeMS: 8000 }) });
  } catch (e) {
    return Response.json({ env, db: "error", message: String((e as Error).message).replace(/mongodb(\+srv)?:\/\/\S+/g, "[uri]").slice(0, 200) });
  }
}
