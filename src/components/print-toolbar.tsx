"use client";

import { Button } from "@radix-ui/themes";
import { ArrowLeft, Printer } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

export function PrintToolbar() {
  const router = useRouter();
  const [native, setNative] = useState(false);
  // window.print() does nothing inside the iOS/Android app shell, so there we show how to keep the document instead.
  useEffect(() => { void import("@capacitor/core").then(({ Capacitor }) => setNative(Capacitor.isNativePlatform())); }, []);
  return (
    <div className="print-toolbar no-print" role="group" aria-label="คำสั่งเอกสาร">
      <Button variant="soft" color="gray" onClick={() => router.back()}>
        <ArrowLeft size={16} /> กลับ
      </Button>
      {native ? (
        <span style={{ fontSize: 12, color: "var(--gray-11)", textAlign: "right", lineHeight: 1.3 }}>แคปหน้าจอเพื่อเก็บไว้<br />หรือเปิดบนเว็บเพื่อพิมพ์ PDF</span>
      ) : (
        <Button onClick={() => window.print()}>
          <Printer size={16} /> พิมพ์ / บันทึก PDF
        </Button>
      )}
    </div>
  );
}
