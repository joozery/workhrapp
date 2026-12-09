import { getCurrentManager } from "@/lib/current-manager";
import { getDocSettings } from "@/lib/doc-settings-db";
import { readFile } from "@/lib/storage";

export async function GET(req: Request, { params }: { params: Promise<{ which: string }> }) {
  if (!(await getCurrentManager())) return new Response("unauthorized", { status: 401 });
  const { which } = await params;
  const docs = await getDocSettings(new URL(req.url).searchParams.get("branch") ?? "");
  const file = which === "logo" ? docs.logo : which === "signature" ? docs.signer.image : undefined;
  if (!file) return new Response("not found", { status: 404 });
  try {
    const { body, type } = await readFile(file.key);
    return new Response(Buffer.from(body), { headers: { "Content-Type": type, "Cache-Control": "private, no-store" } });
  } catch { return new Response("not found", { status: 404 }); }
}
