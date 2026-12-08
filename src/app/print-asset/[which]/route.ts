import { requireEmployee } from "@/lib/current-employee";
import { getDocSettings } from "@/lib/doc-settings-db";
import { readFile, storageConfigured } from "@/lib/storage";

/** Letterhead logo / signature image, served from our own origin so the PDF export can draw it. Signed-in employees only. */
export async function GET(_req: Request, { params }: { params: Promise<{ which: string }> }) {
  const { which } = await params;
  await requireEmployee();
  if (!storageConfigured()) return new Response("storage not configured", { status: 503 });
  const docs = await getDocSettings();
  const file = which === "logo" ? docs.logo : which === "signature" ? docs.signer.image : undefined;
  if (!file) return new Response("not found", { status: 404 });
  const { body, type } = await readFile(file.key);
  return new Response(body as BodyInit, { headers: { "Content-Type": type, "Cache-Control": "private, max-age=300" } });
}
