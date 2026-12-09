"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button, Text } from "@radix-ui/themes";
import { resetDocuments } from "@/app/(manager)/m/documents/actions";
import { useConfirm } from "./confirm-provider";

export function ResetDocuments({ branchId = "", hasOverride = true }: { branchId?: string; hasOverride?: boolean }) {
  const router = useRouter();
  const confirm = useConfirm();
  const [pending, start] = useTransition();
  const [error, setError] = useState("");
  if (branchId && !hasOverride) return null;
  return (
    <>
      <Button color="red" variant="soft" disabled={pending} onClick={async () => {
        if (!(await confirm({ title: branchId ? "กลับไปใช้เทมเพลตกลาง?" : "คืนค่าเริ่มต้นทั้งหมด?", description: branchId ? "เทมเพลตเฉพาะสาขานี้จะถูกลบ พนักงานของสาขาจะใช้แบบกลาง" : "ข้อความเอกสารกลับเป็นแบบมาตรฐาน และโลโก้/ลายเซ็นที่อัปโหลดไว้จะถูกลบ", confirmLabel: branchId ? "ใช้แบบกลาง" : "คืนค่า", danger: true }))) return;
        start(async () => { const r = await resetDocuments(branchId); if (r) setError(r); else router.refresh(); });
      }}>{branchId ? "กลับไปใช้เทมเพลตกลาง" : "คืนค่าเริ่มต้น"}</Button>
      {error && <Text size="2" color="red" role="alert">{error}</Text>}
    </>
  );
}
