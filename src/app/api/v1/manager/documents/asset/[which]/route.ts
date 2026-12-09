import { type NextRequest } from "next/server";
import { apiManager } from "@/lib/api-auth";
import { getDocSettings } from "@/lib/doc-settings-db";
import { readFile } from "@/lib/storage";

/** Streams the saved logo / signature image (bearer auth) for the app's preview. ?branch= selects a branch template. */
export async function GET(request: NextRequest, { params }: { params: Promise<{ which: string }> }) {
  if (!(await apiManager(request))) return new Response("unauthorized", { status: 401 });
  const { which } = await params;
  const docs = await getDocSettings(request.nextUrl.searchParams.get("branch") ?? "");
  const file = which === "logo" ? docs.logo : which === "signature" ? docs.signer.image : undefined;
  if (!file) return new Response("not found", { status: 404 });
  try {
    const { body, type } = await readFile(file.key);
    return new Response(Buffer.from(body), { headers: { "Content-Type": type, "Cache-Control": "private, no-store" } });
  } catch { return new Response("not found", { status: 404 }); }
}
