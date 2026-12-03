import { BriefcaseBusiness, CircleHelp, ContactRound, Wallet } from "lucide-react";
import { ProfileDemoLinks } from "@/components/employee-profile/profile-demo-links";
import { ProfileDetails } from "@/components/employee-profile/profile-details";
import { ProfileHero } from "@/components/employee-profile/profile-hero";
import { CURRENT_EMPLOYEE_ID, fullName, getBranch, getEmployee, TODAY } from "@/lib/mock";
import { baht, thaiDate } from "@/lib/format";
import { tenure, tenureText } from "@/lib/payroll";
import "./profile.css";

export const metadata = { title: "ข้อมูลของฉัน | Work HR" };

export default function ProfilePage() {
  const employee = getEmployee(CURRENT_EMPLOYEE_ID);
  const { name: branch } = getBranch(employee.branchId);

  return (
    <main className="employee-profile">
      <h1>ข้อมูลของฉัน</h1>
      <ProfileHero
        fullName={fullName(employee)}
        nickname={employee.nickname}
        avatarSrc={employee.avatarSrc}
        position={employee.position}
        branch={branch}
        code={employee.code}
      />
      <ProfileDetails
        id="profile-work"
        title="ข้อมูลการทำงาน"
        icon={BriefcaseBusiness}
        rows={[
          { label: "วันเริ่มงาน", value: thaiDate(employee.startDate) },
          { label: "อายุงาน", value: tenureText(tenure(employee.startDate, TODAY)) },
        ]}
      />
      <ProfileDetails
        id="profile-personal"
        title="ข้อมูลส่วนตัว"
        icon={ContactRound}
        rows={[
          { label: "ชื่อเล่น", value: employee.nickname },
          { label: "เบอร์โทร", value: employee.phone },
          { label: "เลขบัตรประชาชน", value: employee.idCardMasked },
        ]}
      />
      <ProfileDetails
        id="profile-payroll"
        title="เงินเดือนและบัญชี"
        icon={Wallet}
        rows={[
          { label: "เงินเดือน", value: `${baht(employee.salary)} บาท` },
          { label: "ค่าตำแหน่ง", value: `${baht(employee.positionAllowance)} บาท` },
          { label: "บัญชีรับเงินเดือน", value: employee.bank },
        ]}
      />
      <p className="profile-help">
        <CircleHelp size={17} aria-hidden="true" />
        หากข้อมูลไม่ถูกต้อง ติดต่อแอดมินเพื่อแก้ไข
      </p>
      <ProfileDemoLinks />
    </main>
  );
}
