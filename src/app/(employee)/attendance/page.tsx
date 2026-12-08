import { Box, Card, Flex, Text } from "@radix-ui/themes";
import { AttendanceToday } from "@/components/employee-attendance/attendance-today";
import { PageHeader } from "@/components/page-header";
import { StatusBadge } from "@/components/status-badge";
import { summarize } from "@/lib/attendance";
import { requireEmployee } from "@/lib/current-employee";
import { attendanceFor, currentMonth, shiftFor } from "@/lib/employee-data";
import { thaiMonth, thaiShortDate } from "@/lib/format";

// Per-employee data: always rendered per request, so don't require an instant (prerendered) navigation shell.
export const instant = false;

export default async function AttendancePage() {
  const employee = await requireEmployee();
  const month = currentMonth();
  const records = await attendanceFor(employee, month);
  const s = summarize(records);
  const shift = await shiftFor(employee);
  const days = records.toReversed();
  return (
    <>
      <PageHeader title="เวลาเข้างาน" />
      <Box px="4">
        <Flex direction="column" gap="4" mb="4">
          <AttendanceToday shift={shift} />
        </Flex>
        <Text as="p" size="3" weight="bold" mb="1">ประวัติ {thaiMonth(month)}</Text>
        <Text as="p" size="2" color="gray" mb="3">
          มา {s.worked} วัน · สาย {s.late} ครั้ง ({s.lateMinutes} นาที) · ลา {s.leave} · ขาด {s.absent}
        </Text>
        <Flex direction="column" gap="2" pb="4">
          {days.length === 0 && <Card><Text size="2" color="gray">ยังไม่มีประวัติในเดือนนี้</Text></Card>}
          {days.map((d) => (
            <Card key={d.date}>
              <Flex justify="between" align="center">
                <Box>
                  <Text as="p" size="2" weight="medium">{thaiShortDate(d.date)}</Text>
                  <Text as="p" size="1" color="gray">
                    {d.checkIn ? `${d.checkIn} – ${d.checkOut ?? "ยังไม่ออกงาน"}` : "—"}
                    {d.lateMinutes ? ` · สาย ${d.lateMinutes} นาที` : ""}
                  </Text>
                </Box>
                <StatusBadge status={d.status} />
              </Flex>
            </Card>
          ))}
        </Flex>
      </Box>
    </>
  );
}
