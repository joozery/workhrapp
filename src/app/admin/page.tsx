import Link from "next/link";
import { Box, Card, Flex, Grid, Heading, Table, Text } from "@radix-ui/themes";
import { branches, docRequests, employees, advances } from "@/lib/mock";
import { branchDaily, computePayslip } from "@/lib/payroll";
import { baht, num, thaiMonth } from "@/lib/format";

const MONTH = "2026-11";

export default function AdminDashboard() {
  const slips = employees.map((e) => computePayslip(e.id, MONTH));
  const kpis = [
    ["พนักงาน", `${employees.length} คน`],
    ["เงินเดือนสุทธิรวม", `${baht(slips.reduce((s, x) => s + x.net, 0))} ฿`],
    ["ค่าคอมรวม", `${baht(slips.reduce((s, x) => s + x.commission, 0))} ฿`],
    ["คำขอรออนุมัติ", `${docRequests.filter((r) => r.status === "pending").length + advances.filter((a) => a.status === "pending").length} รายการ`],
  ];
  return (
    <Box>
      <Heading size="6" mb="1">ภาพรวม</Heading>
      <Text as="p" color="gray" mb="4">งวด {thaiMonth(MONTH)}</Text>
      <Grid columns={{ initial: "2", md: "4" }} gap="3" mb="5">
        {kpis.map(([k, v]) => (
          <Card key={k}><Text as="p" size="1" color="gray">{k}</Text><Text as="p" size="5" weight="bold">{v}</Text></Card>
        ))}
      </Grid>
      <Heading size="4" mb="2">ค่าคอมรายสาขา</Heading>
      <Card mb="4">
        <Table.Root>
          <Table.Header>
            <Table.Row>
              <Table.ColumnHeaderCell>สาขา</Table.ColumnHeaderCell>
              <Table.ColumnHeaderCell justify="end">ยอดขาย</Table.ColumnHeaderCell>
              <Table.ColumnHeaderCell justify="end">อัตรา</Table.ColumnHeaderCell>
              <Table.ColumnHeaderCell justify="end">หักผิดพลาด</Table.ColumnHeaderCell>
              <Table.ColumnHeaderCell justify="end">ค่าคอมสุทธิ</Table.ColumnHeaderCell>
            </Table.Row>
          </Table.Header>
          <Table.Body>
            {branches.map((b) => {
              const d = branchDaily(b.id, MONTH);
              return (
                <Table.Row key={b.id}>
                  <Table.RowHeaderCell>{b.name}</Table.RowHeaderCell>
                  <Table.Cell justify="end">{num(d.reduce((s, x) => s + x.sales, 0))}</Table.Cell>
                  <Table.Cell justify="end">{b.commissionRate * 100}%</Table.Cell>
                  <Table.Cell justify="end">{baht(d.reduce((s, x) => s + x.branchErrors, 0))}</Table.Cell>
                  <Table.Cell justify="end">{baht(d.reduce((s, x) => s + x.netPool, 0))}</Table.Cell>
                </Table.Row>
              );
            })}
          </Table.Body>
        </Table.Root>
      </Card>
      <Flex gap="3"><Link href="/admin/payroll">→ ไปหน้าเงินเดือน</Link><Link href="/admin/commission">→ รายละเอียดค่าคอมรายวัน</Link></Flex>
    </Box>
  );
}
