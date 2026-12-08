import { redirect } from "next/navigation";
import { LoginEntry } from "@/components/login/login-entry";
import { LoginPhoto } from "@/components/login/login-photo";
import { LoginForm } from "@/components/login/login-form";
import { getCurrentManager } from "@/lib/current-manager";
import { WooBrand } from "@/components/woo-brand";
import { getCurrentEmployee } from "@/lib/current-employee";

export const metadata = { title: "เข้าสู่ระบบ | Work HR" };

export default async function LoginPage() {
  // Already signed in (e.g. reopening the app): go straight to the app.
  if (await getCurrentEmployee()) redirect("/home");
  if (await getCurrentManager()) redirect("/m");

  return (
    <LoginEntry>
      <main className="login-shell">
        <div className="login-panel">
          <WooBrand />
          <LoginPhoto />
          <LoginForm />
        </div>
      </main>
    </LoginEntry>
  );
}
