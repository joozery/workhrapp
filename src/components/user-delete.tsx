"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button, Text } from "@radix-ui/themes";
import { deleteUser } from "@/app/(manager)/m/admin-actions";
import { useConfirm } from "./confirm-provider";

export function UserDelete({ id }: { id: string }) {
  const router = useRouter();
  const confirm = useConfirm();
  const [pending, start] = useTransition();
  const [error, setError] = useState("");
  return (
    <>
      <Button color="red" variant="soft" disabled={pending} onClick={async () => {
        if (!(await confirm({ title: `ลบผู้ใช้ "${id}"?`, description: "ผู้ใช้นี้จะเข้าสู่ระบบไม่ได้อีก", confirmLabel: "ลบ", danger: true }))) return;
        start(async () => { const r = await deleteUser(id); if (r) setError(r); else router.refresh(); });
      }}>ลบผู้ใช้นี้</Button>
      {error && <Text size="2" color="red" role="alert">{error}</Text>}
    </>
  );
}
