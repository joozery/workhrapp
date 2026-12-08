import { redirect } from "next/navigation";
import { LoginEntry } from "@/components/login/login-entry";
import { LoginPhoto } from "@/components/login/login-photo";
import { EmployeeLoginForm } from "@/components/login/employee-login-form";
import { WooBrand } from "@/components/woo-brand";
import { getCurrentEmployee } from "@/lib/current-employee";

export const metadata = { title: "เข้าสู่ระบบ | Work HR" };

export default async function LoginPage() {
  // Already signed in (e.g. reopening the app): go straight to the app.
  if (await getCurrentEmployee()) redirect("/home");

  return (
    <LoginEntry>
      <main className="login-shell">
        <div className="login-panel">
          <WooBrand />
          <LoginPhoto />
          <EmployeeLoginForm />
        </div>
      </main>
    </LoginEntry>
  );
}
