"use client";

import { LogOut } from "lucide-react";
import { useTransition } from "react";
import { logoutManager } from "@/app/login-actions";
import { useConfirm } from "./confirm-provider";

export function LogoutManager() {
  const confirm = useConfirm();
  const [pending, start] = useTransition();
  return (
    <button type="button" disabled={pending} onClick={async () => { if (await confirm({ title: "ออกจากระบบ?", description: "ครั้งหน้าต้องเข้าสู่ระบบใหม่", confirmLabel: "ออกจากระบบ" })) start(() => logoutManager()); }}>
      <LogOut size={20} aria-hidden="true" /><span>ออกจากระบบ</span>
    </button>
  );
}
