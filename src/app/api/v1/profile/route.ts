import { type NextRequest } from "next/server";
import { apiEmployee, fail, ok } from "@/lib/api-auth";
import { maskAccount, maskIdCard, todayBangkok } from "@/lib/attendance";
import { collections } from "@/lib/mongodb";
import { tenure, tenureText } from "@/lib/tenure";

export async function GET(request: NextRequest) {
  const me = await apiEmployee(request);
  if (!me) return fail("unauthorized", 401);
  const { employees } = await collections();
  const secret = await employees.findOne({ _id: me._id }, { projection: { idCard: 1, bankAccount: 1, photo: 1 } });
  return ok({
    fullName: `${me.prefix}${me.firstName} ${me.lastName}`,
    nickname: me.nickname, position: me.position, branch: me.branch?.name ?? "", code: me.code,
    startDate: me.startDate, tenure: tenureText(tenure(me.startDate, todayBangkok())),
    phone: me.phone || "", idCard: maskIdCard(secret?.idCard),
    salary: me.salary, positionAllowance: me.positionAllowance, diligenceAllowance: me.diligenceAllowance ?? 0,
    bank: [me.bankName, maskAccount(secret?.bankAccount)].filter(Boolean).join(" "),
    hasPhoto: Boolean(secret?.photo),
  });
}
