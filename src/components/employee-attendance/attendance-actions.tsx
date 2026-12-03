"use client";

import { useState } from "react";
import Link from "next/link";
import { Button, Callout, Card, Flex, Heading, Text } from "@radix-ui/themes";
import { Fingerprint } from "lucide-react";
import { startAuthentication, startRegistration } from "@simplewebauthn/browser";
import type {
  PublicKeyCredentialCreationOptionsJSON,
  PublicKeyCredentialRequestOptionsJSON,
} from "@simplewebauthn/browser";
import type { Ceremony, EmployeeActivity } from "@/lib/employee-activity-types";
import { employeeRequest, useEmployeeActivity } from "./activity-provider";

export function AttendanceActions() {
  const { activity, loadError, setActivity } = useEmployeeActivity();
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const punch = activity?.punches.find(row => row.date === activity.today);
  const completed = Boolean(punch?.checkOut);
  const nextPunch = punch ? "check-out" : "check-in";

  async function confirm(ceremony: Ceremony) {
    setPending(true);
    setMessage("");
    setError("");
    try {
      if (!window.isSecureContext || !window.PublicKeyCredential) {
        setError("อุปกรณ์นี้ต้องเปิดแอปผ่าน HTTPS และใช้เบราว์เซอร์ที่รองรับ Passkey");
        return;
      }
      const request = { action: "options", ceremony };
      let challenge: string;
      let response;
      if (ceremony === "register") {
        const optionsJSON = await employeeRequest<PublicKeyCredentialCreationOptionsJSON>(request);
        challenge = optionsJSON.challenge;
        response = await startRegistration({ optionsJSON });
      } else {
        const optionsJSON = await employeeRequest<PublicKeyCredentialRequestOptionsJSON>(request);
        challenge = optionsJSON.challenge;
        response = await startAuthentication({ optionsJSON });
      }

      const result = await employeeRequest<EmployeeActivity>({ action: "verify", ceremony, challenge, response });
      setActivity(result);
      setMessage(ceremony === "register" ? "ตั้งค่าสำเร็จ พร้อมลงเวลา" : "บันทึกเวลาเรียบร้อยแล้ว");
    } catch (err) {
      const cancelled = err instanceof Error && ["NotAllowedError", "AbortError"].includes(err.name);
      setError(cancelled ? "การยืนยันถูกยกเลิกหรือหมดเวลา กรุณาลองอีกครั้ง"
        : err instanceof Error ? err.message : "ทำรายการไม่สำเร็จ กรุณาลองอีกครั้ง");
    } finally {
      setPending(false);
    }
  }

  return (
    <Card size="3">
      <Flex direction="column" gap="3">
        <Heading size="4" as="h2">ลงเวลาเข้า–ออกงาน</Heading>
        <Text size="2" color="gray">ยืนยันด้วยลายนิ้วมือ ใบหน้า หรือ PIN ตามที่อุปกรณ์รองรับ</Text>
        {loadError && <Text size="2" color="red" role="alert">โหลดสถานะไม่ได้ กรุณาเปิดหน้านี้อีกครั้ง</Text>}
        {!activity && !loadError && <Text size="2" role="status">กำลังโหลดสถานะ…</Text>}
        {activity && !activity.signedIn && (
          <Button asChild><Link href="/">เข้าสู่ระบบเพื่อลงเวลา</Link></Button>
        )}
        {activity?.signedIn && (
          <>
            {activity.hasPasskey && !completed && (
              <Button size="3" disabled={pending} onClick={() => void confirm(nextPunch)}>
                <Fingerprint size={18} aria-hidden="true" />
                {pending ? "กำลังยืนยัน…" : punch ? "ยืนยันและออกงาน" : "ยืนยันและเข้างาน"}
              </Button>
            )}
            {completed && <Text size="2" color="green">ลงเวลาเข้าและออกงานครบแล้ววันนี้</Text>}
            <Button
              size="2"
              variant={activity.hasPasskey ? "soft" : "solid"}
              disabled={pending}
              onClick={() => void confirm("register")}
            >
              {activity.hasPasskey ? "เพิ่มอุปกรณ์ยืนยันตัวตน" : "ตั้งค่าการยืนยันตัวตน"}
            </Button>
          </>
        )}
        {message && <Callout.Root color="green" role="status"><Callout.Text>{message}</Callout.Text></Callout.Root>}
        {error && <Callout.Root color="red" role="alert"><Callout.Text>{error}</Callout.Text></Callout.Root>}
      </Flex>
    </Card>
  );
}
