import { Box, Card, Heading, Table, Text } from "@radix-ui/themes";
import { employees, getBranch, TODAY, fullName } from "@/lib/mock";
import { baht, thaiDate } from "@/lib/format";
import { tenure, tenureText } from "@/lib/payroll";

export default function AdminEmployeesPage() {
  return (
    <Box>
      <Heading size="6" mb="1">พนักงาน</Heading>
      <Text as="p" color="gray" mb="4">ประวัติพนักงาน เงินเดือน และค่าตำแหน่ง</Text>
      <Card style={{ overflowX: "auto" }}>
        <Table.Root>
          <Table.Header>
            <Table.Row>
              {["รหัส", "ชื่อ-สกุล", "ตำแหน่ง", "สาขา", "เริ่มงาน", "อายุงาน", "เงินเดือน", "ค่าตำแหน่ง"].map((h) => (
                <Table.ColumnHeaderCell key={h}>{h}</Table.ColumnHeaderCell>
              ))}
            </Table.Row>
          </Table.Header>
          <Table.Body>
            {employees.map((e) => (
              <Table.Row key={e.id}>
                <Table.Cell>{e.code}</Table.Cell>
                <Table.RowHeaderCell>{fullName(e)} ({e.nickname})</Table.RowHeaderCell>
                <Table.Cell>{e.position}</Table.Cell>
                <Table.Cell>{getBranch(e.branchId).name}</Table.Cell>
                <Table.Cell>{thaiDate(e.startDate)}</Table.Cell>
                <Table.Cell>{tenureText(tenure(e.startDate, TODAY))}</Table.Cell>
                <Table.Cell justify="end">{baht(e.salary)}</Table.Cell>
                <Table.Cell justify="end">{baht(e.positionAllowance)}</Table.Cell>
              </Table.Row>
            ))}
          </Table.Body>
        </Table.Root>
      </Card>
    </Box>
  );
}
