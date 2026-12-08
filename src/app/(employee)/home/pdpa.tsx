"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button, Callout, Text } from "@radix-ui/themes";
import { acceptPdpa } from "./pdpa-actions";

export function PdpaConsent() {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState("");
  return (
    <Callout.Root color="amber" style={{ margin: "0 16px 12px" }}>
      <Callout.Text>
        <strong>ความเป็นส่วนตัวของข้อมูล (PDPA)</strong>
        <br />
        บริษัทเก็บและใช้ข้อมูลส่วนบุคคลของคุณ (ชื่อ เลขบัตรประชาชน บัญชีธนาคาร เวลาเข้า-ออกงาน เอกสารการลา) เพื่อการบริหารงานบุคคลและจ่ายเงินเดือนเท่านั้น และไม่เปิดเผยแก่บุคคลภายนอก คุณขอดูหรือขอให้ลบข้อมูลได้ที่ฝ่ายบุคคล
      </Callout.Text>
      {error && <Text size="1" color="red" as="p">{error}</Text>}
      <Button mt="2" disabled={pending} onClick={() => start(async () => { const r = await acceptPdpa(); if (!r.ok) setError(r.error); else router.refresh(); })}>{pending ? "กำลังบันทึก…" : "รับทราบและยินยอม"}</Button>
    </Callout.Root>
  );
}
