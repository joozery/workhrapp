import { Box, Card, Flex, Text } from "@radix-ui/themes";
import { AttendanceActions } from "@/components/employee-attendance/attendance-actions";
import { RecordedAttendance } from "@/components/employee-attendance/recorded-attendance";
import { PageHeader } from "@/components/page-header";
import { StatusBadge } from "@/components/status-badge";
import { CURRENT_EMPLOYEE_ID, monthAttendance } from "@/lib/mock";
import { thaiMonth, thaiShortDate } from "@/lib/format";
import { attendanceSummary } from "@/lib/payroll";

const METHOD = { fingerprint: "สแกนนิ้ว", face: "สแกนหน้า", "app-gps": "แอป + GPS" };
const MONTH = "2026-11";

export default function AttendancePage() {
  const days = monthAttendance(CURRENT_EMPLOYEE_ID, MONTH).reverse();
  const s = attendanceSummary(CURRENT_EMPLOYEE_ID, MONTH);
  return (
    <>
      <PageHeader title="เข้างาน" />
      <Box px="4">
        <Flex direction="column" gap="4" mb="4">
          <AttendanceActions />
          <RecordedAttendance />
        </Flex>
        <Text as="p" size="3" weight="bold" mb="1">ประวัติตัวอย่าง {thaiMonth(MONTH)}</Text>
        <Text as="p" size="2" color="gray" mb="3">
          มา {s.worked} วัน · สาย {s.late} ครั้ง ({s.lateMinutes} นาที) · ลา {s.leave} · ขาด {s.absent}
        </Text>
        <Flex direction="column" gap="2" pb="4">
          {days.map((d) => (
            <Card key={d.date}>
              <Flex justify="between" align="center">
                <Box>
                  <Text as="p" size="2" weight="medium">{thaiShortDate(d.date)}</Text>
                  <Text as="p" size="1" color="gray">
                    {d.checkIn ? `${d.checkIn} – ${d.checkOut} · ${METHOD[d.method!]}` : "—"}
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
