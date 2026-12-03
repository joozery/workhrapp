"use client";

import { Card, Flex, Heading, Text } from "@radix-ui/themes";
import { thaiShortDate, thaiWorkTime } from "@/lib/format";
import { useEmployeeActivity } from "./activity-provider";

export function RecordedAttendance() {
  const { activity } = useEmployeeActivity();
  if (!activity?.punches.length) return null;

  return (
    <section aria-labelledby="recorded-attendance">
      <Heading id="recorded-attendance" as="h2" size="3" mb="2">เวลาที่บันทึกผ่านแอป</Heading>
      <Flex direction="column" gap="2">
        {activity.punches.map(punch => (
          <Card key={punch.date}>
            <Text as="p" size="2" weight="medium">{thaiShortDate(punch.date)}</Text>
            <Text as="p" size="2" color="gray">
              เข้า {thaiWorkTime(punch.checkIn)} · ออก {punch.checkOut ? thaiWorkTime(punch.checkOut) : "—"}
            </Text>
          </Card>
        ))}
      </Flex>
    </section>
  );
}
