import { type NextRequest } from "next/server";
import { apiEmployee } from "@/lib/api-auth";
import { collections } from "@/lib/mongodb";
import { signedUrl, storageConfigured } from "@/lib/storage";

export async function GET(request: NextRequest) {
  const me = await apiEmployee(request);
  if (!me) return new Response("unauthorized", { status: 401 });
  if (!storageConfigured()) return new Response("storage", { status: 503 });
  const { employees } = await collections();
  const e = await employees.findOne({ _id: me._id }, { projection: { photo: 1 } });
  if (!e?.photo) return new Response("none", { status: 404 });
  return Response.redirect(await signedUrl(e.photo), 302);
}
