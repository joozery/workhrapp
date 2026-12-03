import { Avatar, Box, Card, Flex, Text } from "@radix-ui/themes";
import { PageHeader } from "@/components/page-header";
import { employees, getBranch } from "@/lib/mock";
import { attendanceSummary, computePayslip } from "@/lib/payroll";
import { baht, thaiMonth } from "@/lib/format";

const MONTH = "2026-11";

export default function OwnerStaffPage() {
  return (
    <>
      <PageHeader title="พนักงาน" subtitle={`สถิติ${thaiMonth(MONTH)}`} />
      <Box px="4" pb="4">
        <Flex direction="column" gap="2">
          {employees.map((e) => {
            const s = attendanceSummary(e.id, MONTH);
            const slip = computePayslip(e.id, MONTH);
            return (
              <Card key={e.id}>
                <Flex gap="3" align="center">
                  <Avatar fallback={e.nickname} radius="full" />
                  <Box flexGrow="1">
                    <Text as="p" size="2" weight="medium">{e.firstName} {e.lastName} · {e.position}</Text>
                    <Text as="p" size="1" color="gray">{getBranch(e.branchId).name}</Text>
                    <Text as="p" size="1">
                      มา {s.worked} · <Text color="amber">สาย {s.late}</Text> · ลา {s.leave} · <Text color="red">ขาด {s.absent}</Text>
                    </Text>
                  </Box>
                  <Box style={{ textAlign: "right" }}>
                    <Text as="p" size="1" color="gray">สุทธิ</Text>
                    <Text as="p" size="2" weight="bold">{baht(slip.net)}</Text>
                  </Box>
                </Flex>
              </Card>
            );
          })}
        </Flex>
      </Box>
    </>
  );
}
