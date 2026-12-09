import { type NextRequest } from "next/server";
import { fail } from "@/lib/api-auth";

/** In-app check-in was removed: attendance now comes from the scanner device only (web: dcd598c). Kept so old app builds get a clear message. */
export async function POST(_request: NextRequest) {
  return fail("ระบบลงเวลาใช้เครื่องสแกนเท่านั้น ไม่สามารถลงเวลาผ่านแอปได้", 410);
}
