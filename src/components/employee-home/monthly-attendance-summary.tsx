import Image from "next/image";
import { Card, Flex, Heading, Text } from "@radix-ui/themes";
import { thaiMonth } from "@/lib/format";
import type { summarize } from "@/lib/attendance";

type MonthlyAttendanceSummaryProps = {
  month: string;
  attendance: ReturnType<typeof summarize>;
};

export function MonthlyAttendanceSummary({ month, attendance }: MonthlyAttendanceSummaryProps) {
  const stats = [
    { label: "มาทำงาน", value: attendance.worked, unit: "วัน", image: "worked" },
    { label: "มาสาย", value: attendance.late, unit: "ครั้ง", image: "late" },
    { label: "ลา", value: attendance.leave, unit: "วัน", image: "leave" },
    { label: "ขาด", value: attendance.absent, unit: "วัน", image: "absent" },
  ] as const;

  return (
    <section aria-labelledby="month-summary">
      <Heading id="month-summary" as="h2" size="4" mb="3">สรุป{thaiMonth(month)}</Heading>
      <div className="employee-stats">
        {stats.map(({ label, value, unit, image }) => (
          <Card key={label} className="employee-card">
            <Flex align="center" justify="between" gap="2">
              <Flex direction="column" gap="2">
                <Text size="2" weight="medium" className="employee-stat-label">{label}</Text>
                <Text size="6" weight="bold">
                  {value} <Text size="2" color="gray" weight="regular">{unit}</Text>
                </Text>
              </Flex>
              <Image
                src={`/attendance-icons/${image}.webp`}
                alt=""
                width={44}
                height={44}
                className="shrink-0"
                unoptimized
              />
            </Flex>
          </Card>
        ))}
      </div>
    </section>
  );
}
