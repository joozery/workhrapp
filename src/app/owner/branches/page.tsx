import { Box, Card, Flex, Heading, Table, Text } from "@radix-ui/themes";
import { PageHeader } from "@/components/page-header";
import { branches } from "@/lib/mock";
import { branchDaily } from "@/lib/payroll";
import { baht, num, thaiMonth, thaiShortDate } from "@/lib/format";

const MONTH = "2026-11";

export default function OwnerBranchesPage() {
  return (
    <>
      <PageHeader title="สาขา" subtitle={`ยอดขายและค่าคอม ${thaiMonth(MONTH)}`} />
      <Box px="4" pb="4">
        {branches.map((b) => {
          const days = branchDaily(b.id, MONTH);
          const sales = days.reduce((s, d) => s + d.sales, 0);
          const pool = days.reduce((s, d) => s + d.netPool, 0);
          const errs = days.reduce((s, d) => s + d.branchErrors, 0);
          return (
            <Card key={b.id} mb="3">
              <Heading size="3" mb="1">{b.name}</Heading>
              <Flex gap="4" mb="2" wrap="wrap">
                <Text size="2">ยอดขาย <b>{num(sales)}</b></Text>
                <Text size="2">ค่าคอม ({b.commissionRate * 100}%) <b>{baht(pool)}</b></Text>
                {errs > 0 && <Text size="2" color="red">หักผิดพลาด {baht(errs)}</Text>}
              </Flex>
              <Table.Root size="1">
                <Table.Header>
                  <Table.Row>
                    <Table.ColumnHeaderCell>วัน</Table.ColumnHeaderCell>
                    <Table.ColumnHeaderCell justify="end">ยอดขาย</Table.ColumnHeaderCell>
                    <Table.ColumnHeaderCell justify="end">คอม/คน</Table.ColumnHeaderCell>
                  </Table.Row>
                </Table.Header>
                <Table.Body>
                  {days.slice(-5).reverse().map((d) => (
                    <Table.Row key={d.date}>
                      <Table.Cell>{thaiShortDate(d.date)}</Table.Cell>
                      <Table.Cell justify="end">{num(d.sales)}</Table.Cell>
                      <Table.Cell justify="end">{baht(d.perHead)} <Text color="gray">×{d.staff.length}</Text></Table.Cell>
                    </Table.Row>
                  ))}
                </Table.Body>
              </Table.Root>
            </Card>
          );
        })}
      </Box>
    </>
  );
}
