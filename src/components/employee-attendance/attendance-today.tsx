"use client";

import { Badge, Card, Flex, Text } from "@radix-ui/themes";
import { Fingerprint, LogIn, LogOut } from "lucide-react";
import { thaiWorkTime } from "@/lib/format";
import { useEmployeeActivity } from "./activity-provider";

/** Today's scan times. Staff clock in on the branch fingerprint scanner; the app only shows what the scanner recorded. */
export function AttendanceToday({ shift }: { shift: { start: string; end: string } }) {
  const { activity, loadError } = useEmployeeActivity();
  const punch = activity?.punches.find((p) => p.date === activity.today);
  const status = punch?.checkOut ? "ออกงานแล้ว" : punch?.checkIn ? "เข้างานแล้ว" : "ยังไม่สแกน";
  return (
    <Card size="3">
      <Flex direction="column" gap="3">
        <Flex justify="between" align="center">
          <Text as="p" size="4" weight="bold">วันนี้ · กะ {shift.start}–{shift.end} น.</Text>
          <Badge color={punch ? "green" : "gray"} variant="soft">{status}</Badge>
        </Flex>
        {loadError && <Text size="2" color="red" role="alert">โหลดสถานะไม่ได้ กรุณาเปิดหน้านี้อีกครั้ง</Text>}
        <Flex gap="3">
          <Flex direction="column" gap="1" style={{ flex: 1 }}>
            <Flex align="center" gap="1"><LogIn size={14} aria-hidden="true" color="var(--gray-11)" /><Text size="2" color="gray">เข้างาน</Text></Flex>
            <Text size="6" weight="bold">{punch ? thaiWorkTime(punch.checkIn) : "—"}</Text>
          </Flex>
          <Flex direction="column" gap="1" style={{ flex: 1 }}>
            <Flex align="center" gap="1"><LogOut size={14} aria-hidden="true" color="var(--gray-11)" /><Text size="2" color="gray">ออกงาน</Text></Flex>
            <Text size="6" weight="bold">{punch?.checkOut ? thaiWorkTime(punch.checkOut) : "—"}</Text>
          </Flex>
        </Flex>
        <Flex gap="2" align="start"><Fingerprint size={14} aria-hidden="true" color="var(--gray-11)" style={{ flexShrink: 0, marginTop: 2 }} /><Text size="1" color="gray">ลงเวลาด้วยเครื่องสแกนนิ้วที่สาขา แอปแสดงผลที่เครื่องบันทึกไว้ ถ้าลืมสแกนให้ส่งคำขอแก้ไขเวลาที่หน้า ลา/เบิก</Text></Flex>
      </Flex>
    </Card>
  );
}
