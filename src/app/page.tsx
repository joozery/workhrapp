import { LoginEntry } from "@/components/login/login-entry";
import { LoginPhoto } from "@/components/login/login-photo";
import { EmployeeLoginForm } from "@/components/login/employee-login-form";
import { WooBrand } from "@/components/woo-brand";
import { CURRENT_EMPLOYEE_ID, DEMO_EMPLOYEE_PASSWORD, getEmployee } from "@/lib/mock";

export const metadata = { title: "เข้าสู่ระบบ | Work HR" };

export default function LoginPage() {
  const demoEmployee = getEmployee(CURRENT_EMPLOYEE_ID);

  return (
    <LoginEntry>
      <main className="login-shell">
        <div className="login-panel">
          <WooBrand logoSrc="/wooyou-header-logo.webp" />
          <LoginPhoto />
          <EmployeeLoginForm demoCode={demoEmployee.code} demoPassword={DEMO_EMPLOYEE_PASSWORD} />
        </div>
      </main>
    </LoginEntry>
  );
}
