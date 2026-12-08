import { getCurrentManager } from "@/lib/current-manager";
import { collections } from "@/lib/mongodb";
import { readFile } from "@/lib/storage";

/** Employee profile photo for HR / executive screens (employees have their own /avatar route). */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await getCurrentManager())) return new Response("unauthorized", { status: 401 });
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
