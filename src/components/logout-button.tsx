"use client";

import { LogOut } from "lucide-react";
import { useTransition } from "react";
import { logoutEmployee } from "@/app/login-actions";
import { useConfirm } from "./confirm-provider";

export function LogoutButton() {
  const confirm = useConfirm();
  const [pending, start] = useTransition();
  return (
    <button type="button" disabled={pending} onClick={async () => { if (await confirm({ title: "ออกจากระบบ?", description: "ครั้งหน้าต้องเข้าสู่ระบบใหม่", confirmLabel: "ออกจากระบบ" })) start(() => logoutEmployee()); }}>
      <LogOut size={18} aria-hidden="true" /><span>ออกจากระบบ</span>
    </button>
  );
}
