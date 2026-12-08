import { Avatar, Badge, Box, Card, Flex, Grid, Heading, Text } from "@radix-ui/themes";
import { Fingerprint, ScanFace, Smartphone } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { StatusBadge } from "@/components/status-badge";
import { attendanceOn, branches, employees, getBranch, NOW_TIME, TODAY } from "@/lib/mock";
import { thaiDate } from "@/lib/format";

const METHOD_ICON = { fingerprint: Fingerprint, face: ScanFace, "app-gps": Smartphone };

export default function OwnerTodayPage() {
  const rows = employees.map((e) => ({ e, a: attendanceOn(e.id, TODAY) }));
  const checkedIn = rows.filter((r) => r.a.checkIn).sort((x, y) => y.a.checkIn!.localeCompare(x.a.checkIn!));
  const notYet = rows.filter((r) => r.a.status === "absent");
  const count = (s: string) => rows.filter((r) => r.a.status === s).length;

  return (
    <>
      <PageHeader title="วันนี้" subtitle={`${thaiDate(TODAY)} · อัปเดต ${NOW_TIME} น.`} />
      <Box px="4" pb="4">
        <Grid columns="4" gap="2" mb="4">
          {[
            ["ตรงเวลา", count("present"), "green"],
            ["สาย", count("late"), "amber"],
            ["ลา/หยุด", count("leave") + count("off"), "blue"],
            ["ยังไม่เข้า", notYet.length, "red"],
          ].map(([label, n, color]) => (
            <Card key={label as string}>
              <Text as="p" size="6" weight="bold" color={color as "green"}>{n}</Text>
              <Text as="p" size="1" color="gray">{label}</Text>
            </Card>
          ))}
        </Grid>

        {notYet.length > 0 && (
          <Card mb="4" style={{ borderLeft: "4px solid var(--red-9)" }}>
            <Text as="p" size="2" weight="bold" color="red">ยังไม่สแกนเข้างาน (เลยเวลาเข้างาน)</Text>
            {notYet.map(({ e }) => (
              <Text as="p" size="2" key={e.id}>{e.firstName} ({e.nickname}) · {getBranch(e.branchId).name}</Text>
            ))}
          </Card>
        )}

        <Heading size="3" mb="2">แจ้งเตือนการเข้างาน</Heading>
        <Flex direction="column" gap="2" mb="4">
          {checkedIn.map(({ e, a }) => {
            const Icon = METHOD_ICON[a.method!];
            return (
              <Card key={e.id}>
                <Flex gap="3" align="center">
                  <Avatar fallback={e.nickname} radius="full" size="3" />
                  <Box flexGrow="1">
                    <Text as="p" size="2" weight="medium">{e.firstName} สแกนเข้างาน {a.checkIn} น.</Text>
                    <Flex gap="1" align="center"><Icon size={12} color="var(--gray-9)" /><Text size="1" color="gray">{getBranch(e.branchId).name}</Text></Flex>
                  </Box>
                  <StatusBadge status={a.status} />
                </Flex>
              </Card>
            );
          })}
        </Flex>

        <Heading size="3" mb="2">พนักงานแต่ละสาขา</Heading>
        {branches.map((b) => (
          <Card key={b.id} mb="2">
            <Flex justify="between" align="center">
              <Text size="2" weight="medium">{b.name}</Text>
              <Flex gap="1">
                {rows.filter((r) => r.e.branchId === b.id).map(({ e, a }) => (
                  <Badge key={e.id} color={a.checkIn ? "green" : "gray"} variant="soft">{e.nickname}</Badge>
                ))}
              </Flex>
            </Flex>
          </Card>
        ))}
      </Box>
    </>
  );
}
