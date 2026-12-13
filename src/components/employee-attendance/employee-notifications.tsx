"use client";

import Link from "next/link";
import { useState } from "react";
import { Badge, Box, Button, Card, Flex, Text } from "@radix-ui/themes";
import { Bell, ChevronRight } from "lucide-react";
import { thaiShortDate, thaiWorkDate, thaiWorkTime } from "@/lib/format";
import type { EmployeeActivity, EmployeeNotice } from "@/lib/employee-activity-types";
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


  /** Tapping a notice reads just that one; the list then reflects it and the bell badge drops by one. */
  async function markOne(id: string) {
    try {
      setActivity(await employeeRequest<EmployeeActivity>({ action: "read-notice", id }));
    } catch { /* the notice stays unread; "อ่านทั้งหมด" still works */ }
  }

  const when = (n: EmployeeNotice) => n.timestamp.length > 10
    ? `${thaiShortDate(thaiWorkDate(new Date(n.timestamp)))} · ${thaiWorkTime(n.timestamp)} น.`
    : thaiShortDate(n.timestamp);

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
          {activity.notices.map(notice => {
            const inner = (
              <Flex align="center" gap="3">
                <Bell size={17} aria-hidden="true" />
                <Box flexGrow="1">
                  <Text as="p" size="2" weight="medium">{notice.title}</Text>
                  <Text as="p" size="1" color="gray">{when(notice)}</Text>
                </Box>
                {!notice.read && <Badge size="1">ใหม่</Badge>}
                <ChevronRight size={16} aria-hidden="true" />
              </Flex>
            );
            return (
              <Card key={notice.id} asChild>
                <Link href={notice.href} onClick={() => { if (!notice.read) void markOne(notice.id); }}>{inner}</Link>
              </Card>
            );
          })}
        </Flex>
      )}
    </Box>
  );
}
