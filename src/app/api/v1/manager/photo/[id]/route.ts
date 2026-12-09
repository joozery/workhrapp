import { type NextRequest } from "next/server";
import { apiManager } from "@/lib/api-auth";
import { collections } from "@/lib/mongodb";
import { readFile } from "@/lib/storage";

/** Employee profile photo for the HR / executive app (bearer-authenticated twin of /m/photo/[id]). */
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!(await apiManager(request))) return new Response("unauthorized", { status: 401 });
  const { id } = await params;
  const { employees } = await collections();
  const doc = await employees.findOne({ _id: id }, { projection: { photo: 1 } });
  if (!doc?.photo) return new Response("not found", { status: 404 });
  try {
    const { body } = await readFile(doc.photo.key);
    return new Response(Buffer.from(body), { headers: { "Content-Type": doc.photo.type, "Cache-Control": "private, max-age=300" } });
  } catch {
    return new Response("not found", { status: 404 });
  }
}
