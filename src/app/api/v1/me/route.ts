import { type NextRequest } from "next/server";
import { apiEmployee, fail, ok, publicEmployee } from "@/lib/api-auth";

export async function GET(request: NextRequest) {
  const me = await apiEmployee(request);
  return me ? ok(publicEmployee(me)) : fail("unauthorized", 401);
}
