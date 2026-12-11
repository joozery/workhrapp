import Link from "next/link";
import { BriefcaseBusiness, CircleHelp, ContactRound, KeyRound, LogOut, Wallet } from "lucide-react";
import { ProfileDetails } from "@/components/employee-profile/profile-details";
import { ProfileHero } from "@/components/employee-profile/profile-hero";
import { LogoutButton } from "@/components/logout-button";
import { maskAccount, maskIdCard, todayBangkok } from "@/lib/attendance";
import { requireEmployee } from "@/lib/current-employee";
import { baht, thaiDate } from "@/lib/format";
import { collections } from "@/lib/mongodb";
import { tenure, tenureText } from "@/lib/tenure";
import "./profile.css";

export const metadata = { title: "ข้อมูลของฉัน | THR" };

// Per-employee data: always rendered per request, so don't require an instant (prerendered) navigation shell.
export const instant = false;

export default async function ProfilePage() {
  const employee = await requireEmployee();
  // The national ID and account number are only read here, and shown masked.
  const { employees } = await collections();
  const secret = await employees.findOne({ _id: employee._id }, { projection: { idCard: 1, bankAccount: 1, photo: 1 } });
  const bank = [employee.bankName, maskAccount(secret?.bankAccount)].filter(Boolean).join(" ") || "—";

  return (
    <main className="employee-profile">
      <h1>ข้อมูลของฉัน</h1>
      <ProfileHero
        fullName={`${employee.prefix}${employee.firstName} ${employee.lastName}`}
        nickname={employee.nickname}
        photoVersion={secret?.photo?.key.slice(-12)}
        position={employee.position}
        branch={employee.branch?.name ?? "—"}
        code={employee.code}
      />
      <ProfileDetails
        id="profile-work"
        title="ข้อมูลการทำงาน"
        icon={BriefcaseBusiness}
        rows={[
          { label: "วันเริ่มงาน", value: thaiDate(employee.startDate) },
          { label: "อายุงาน", value: tenureText(tenure(employee.startDate, todayBangkok())) },
        ]}
      />
      <ProfileDetails
        id="profile-personal"
        title="ข้อมูลส่วนตัว"
        icon={ContactRound}
        rows={[
          { label: "ชื่อเล่น", value: employee.nickname || "—" },
          { label: "เบอร์โทร", value: employee.phone || "—" },
          { label: "เลขบัตรประชาชน", value: maskIdCard(secret?.idCard) },
        ]}
      />
      <ProfileDetails
        id="profile-payroll"
        title="เงินเดือนและบัญชี"
        icon={Wallet}
        rows={[
          { label: "เงินเดือน", value: `${baht(employee.salary)} บาท` },
          { label: "ค่าตำแหน่ง", value: `${baht(employee.positionAllowance)} บาท` },
          { label: "เบี้ยขยัน", value: `${baht(employee.diligenceAllowance ?? 0)} บาท` },
          { label: "บัญชีรับเงินเดือน", value: bank },
        ]}
      />
      <p className="profile-help">
        <CircleHelp size={17} aria-hidden="true" />
        หากข้อมูลไม่ถูกต้อง ติดต่อฝ่ายบุคคลเพื่อแก้ไข
      </p>
      <nav className="profile-card profile-demo" aria-label="บัญชี">
        <ul>
          <li>
            <Link href="/change-password"><KeyRound size={18} aria-hidden="true" /><span>เปลี่ยนรหัสผ่าน</span></Link>
          </li>
          <li>
            <a href="/privacy" style={{ display: "block", textAlign: "center", padding: "10px 0", textDecoration: "underline", fontSize: 14 }}>นโยบายความเป็นส่วนตัว</a>
            <LogoutButton />
          </li>
        </ul>
      </nav>
    </main>
  );
}
