"use client";

import { Button } from "@radix-ui/themes";
import { ArrowLeft, Download, Printer } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { exportDocumentPdf } from "./pdf-export";

export function PrintToolbar() {
  const router = useRouter();
  const pathname = usePathname();
  const [native, setNative] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function download() {
    setBusy(true); setError("");
    try {
      const name = pathname.split("/").filter(Boolean).slice(1).join("-") || "document";
      await exportDocumentPdf(`${name}.pdf`);
    } catch (e) {
      if (e instanceof Error && /cancel/i.test(e.message)) return;
      const msg = e instanceof Error ? e.message : String(e);
      setError(/not implemented|plugin/i.test(msg) ? "ต้องอัปเดตแอปเป็นเวอร์ชันล่าสุดก่อน" : `สร้างไฟล์ไม่สำเร็จ: ${msg.slice(0, 60)}`);
    } finally { setBusy(false); }
  }
  // window.print() does nothing inside the iOS/Android app shell, so there we show how to keep the document instead.
  useEffect(() => { void import("@capacitor/core").then(({ Capacitor }) => setNative(Capacitor.isNativePlatform())); }, []);
  return (
    <div className="print-toolbar no-print" role="group" aria-label="คำสั่งเอกสาร">
      <Button variant="soft" color="gray" onClick={() => router.back()}>
        <ArrowLeft size={16} /> กลับ
      </Button>
      <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
        {error && <span style={{ fontSize: 12, color: "var(--red-11)" }}>{error}</span>}
        {!native && (
          <Button variant="soft" color="gray" className="print-only-desktop" onClick={() => window.print()}>
            <Printer size={16} /> พิมพ์
          </Button>
        )}
        <Button onClick={download} disabled={busy}>
          <Download size={16} /> {busy ? "กำลังสร้าง…" : "ดาวน์โหลด PDF"}
        </Button>
      </div>
    </div>
  );
}
