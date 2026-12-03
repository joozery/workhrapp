"use client";

import { Button } from "@radix-ui/themes";
import { ArrowLeft, Printer } from "lucide-react";
import { useRouter } from "next/navigation";

export function PrintToolbar() {
  const router = useRouter();
  return (
    <div className="print-toolbar no-print" role="group" aria-label="คำสั่งเอกสาร">
      <Button variant="soft" color="gray" onClick={() => router.back()}>
        <ArrowLeft size={16} /> กลับ
      </Button>
      <Button onClick={() => window.print()}>
        <Printer size={16} /> พิมพ์ / บันทึก PDF
      </Button>
    </div>
  );
}
