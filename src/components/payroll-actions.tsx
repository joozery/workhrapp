"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button, Flex, Text } from "@radix-ui/themes";
import { approvePayroll, closeMonth, reopenMonth, requestApproval } from "@/app/(manager)/m/payroll-actions";
import { useConfirm } from "./confirm-provider";

type Step = { key: string; label: string; run: (m: string) => Promise<string>; title: string; hint: string; danger?: boolean; soft?: boolean };

export function PayrollActions({ month, closed, role, approved, requested }: { month: string; closed: boolean; role: "hr" | "executive"; approved: boolean; requested: boolean }) {
  const router = useRouter();
  const confirm = useConfirm();
  const [pending, start] = useTransition();
  const [error, setError] = useState("");
  const steps: Step[] = closed
    ? role === "executive" ? [{ key: "reopen", label: "เปิดงวดใหม่", run: reopenMonth, title: "เปิดงวดนี้ใหม่?", hint: "สลิปที่ปิดแล้วจะถูกลบ และคำนวณใหม่จากข้อมูลปัจจุบัน", danger: true, soft: true }] : []
    : [
        ...(!approved ? [role === "executive"
          ? { key: "approve", label: "อนุมัติยอดรวม", run: approvePayroll, title: "อนุมัติยอดเงินเดือนงวดนี้?", hint: "ยอดสุทธิรวมตามที่เห็นตอนนี้", soft: true }
          : { key: "request", label: requested ? "ส่งขออนุมัติอีกครั้ง" : "ส่งขออนุมัติผู้บริหาร", run: requestApproval, title: "ส่งยอดให้ผู้บริหารอนุมัติ?", hint: "ถ้าแก้ตัวเลขภายหลัง ต้องขออนุมัติใหม่", soft: true }] : []),
        { key: "close", label: "ปิดงวด", run: closeMonth, title: "ปิดงวดเงินเดือนนี้?", hint: "สลิปจะถูกบันทึกตามตัวเลขปัจจุบันและแก้ไขไม่ได้ (ผู้บริหารเปิดงวดใหม่ได้)" },
      ];
  return (
    <>
      <Flex gap="2" wrap="wrap">
        {steps.map((s) => (
          <Button key={s.key} style={{ flex: 1 }} color={s.danger ? "red" : undefined} variant={s.soft ? "soft" : "solid"} disabled={pending} onClick={async () => {
            if (!(await confirm({ title: s.title, description: s.hint, confirmLabel: s.label, danger: s.danger }))) return;
            start(async () => { const r = await s.run(month); if (r) setError(r); else { setError(""); router.refresh(); } });
          }}>{s.label}</Button>
        ))}
      </Flex>
      {error && <Text size="2" color="red" role="alert">{error}</Text>}
    </>
  );
}
