"use client";

import Link from "next/link";
import { useState } from "react";
import { Badge, Box, Button, Card, Flex, Text } from "@radix-ui/themes";
import { Bell, ChevronRight } from "lucide-react";
import { thaiShortDate, thaiWorkDate, thaiWorkTime } from "@/lib/format";
import type { EmployeeActivity } from "@/lib/employee-activity-types";
import { employeeRequest, useEmployeeActivity } from "./activity-provider";

export function EmployeeNotifications() {
  const { activity, loadError, setActivity } = useEmployeeActivity();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  async function markRead() {
    setPending(true);
    setError("");
    try {
      setActivity(await employeeRequest<EmployeeActivity>({ action: "read-notices" }));
    } catch (err) {
      setError(err instanceof Error ? err.message : "ทำรายการไม่สำเร็จ");
    } finally {
      setPending(false);
    }
  }

  return (
    <Box px="4" pb="4">
      {loadError && <Text color="red" role="alert">โหลดการแจ้งเตือนไม่ได้</Text>}
      {!activity && !loadError && <Text role="status">กำลังโหลดการแจ้งเตือน…</Text>}
      {activity && !activity.signedIn && (
        <Button asChild><Link href="/">เข้าสู่ระบบเพื่อดูการแจ้งเตือน</Link></Button>
      )}
      {activity?.signedIn && (
        <Flex direction="column" gap="2">
          {activity.notices.some(notice => !notice.read) && (
            <Button className="self-end" variant="soft" disabled={pending} onClick={() => void markRead()}>
              อ่านทั้งหมด
            </Button>
          )}
          {error && <Text size="2" color="red" role="alert">{error}</Text>}
          {!activity.notices.length && <Card>ยังไม่มีการแจ้งเตือน</Card>}
          {activity.notices.map(notice => (
            <Card key={notice.id} asChild>
              <Link href={notice.href}>
                <Flex align="center" gap="3">
                  <Bell size={17} aria-hidden="true" />
                  <Box flexGrow="1">
                    <Text as="p" size="2" weight="medium">{notice.title}</Text>
                    <Text as="p" size="1" color="gray">
                      {notice.timestamp.length > 10
                        ? `${thaiShortDate(thaiWorkDate(new Date(notice.timestamp)))} · ${thaiWorkTime(notice.timestamp)} น.`
                        : thaiShortDate(notice.timestamp)}
                    </Text>
                  </Box>
                  {!notice.read && <Badge size="1">ใหม่</Badge>}
                  <ChevronRight size={16} aria-hidden="true" />
                </Flex>
              </Link>
            </Card>
          ))}
        </Flex>
      )}
    </Box>
  );
}
