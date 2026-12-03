"use client";

import { useState } from "react";
import Link from "next/link";
import { Button, Card, Flex, Select, Table, Text } from "@radix-ui/themes";
import { FileText, Send } from "lucide-react";
import { employees } from "@/lib/mock";
import { computePayslip } from "@/lib/payroll";
import { baht, thaiMonth } from "@/lib/format";

const COLS = ["พนักงาน", "เงินเดือน", "ค่าตำแหน่ง", "ค่าคอม", "หักผิดพลาด*", "ประกันสังคม", "หักเบิก", "หักขาดงาน", "สุทธิ", ""];

export function PayrollClient({ months }: { months: string[] }) {
  const [month, setMonth] = useState(months[0]);
  const [sent, setSent] = useState(false);
  const slips = employees.map((e) => computePayslip(e.id, month));
  const sum = (f: (s: (typeof slips)[number]) => number) => baht(slips.reduce((t, s) => t + f(s), 0));

  return (
    <>
      <Flex gap="2" mb="3" align="center" wrap="wrap">
        <Select.Root value={month} onValueChange={(m) => { setMonth(m); setSent(false); }}>
          <Select.Trigger />
          <Select.Content>{months.map((m) => <Select.Item key={m} value={m}>{thaiMonth(m)}</Select.Item>)}</Select.Content>
        </Select.Root>
        <Button onClick={() => setSent(true)} disabled={sent}>
          <Send size={16} /> {sent ? "ส่งสลิปเข้าแอปพนักงานแล้ว" : "ปิดงวดและส่งสลิปเข้าแอปพนักงาน"}
        </Button>
      </Flex>
      <Card style={{ overflowX: "auto" }}>
        <Table.Root size="1">
          <Table.Header>
            <Table.Row>
              {COLS.map((h, i) => <Table.ColumnHeaderCell key={i} justify={i && i < 9 ? "end" : "start"}>{h}</Table.ColumnHeaderCell>)}
            </Table.Row>
          </Table.Header>
          <Table.Body>
            {slips.map((s) => (
              <Table.Row key={s.employee.id}>
                <Table.RowHeaderCell>{s.employee.firstName} <Text color="gray">({s.employee.nickname})</Text></Table.RowHeaderCell>
                <Table.Cell justify="end">{baht(s.employee.salary)}</Table.Cell>
                <Table.Cell justify="end">{baht(s.employee.positionAllowance)}</Table.Cell>
                <Table.Cell justify="end">{baht(s.commission)}</Table.Cell>
                <Table.Cell justify="end">{s.errorTotal ? <Text color="red">{baht(s.errorTotal)}</Text> : "–"}</Table.Cell>
                <Table.Cell justify="end">{baht(s.sso)}</Table.Cell>
                <Table.Cell justify="end">{baht(s.advanceTotal)}</Table.Cell>
                <Table.Cell justify="end">{baht(s.absentDeduction)}</Table.Cell>
                <Table.Cell justify="end"><b>{baht(s.net)}</b></Table.Cell>
                <Table.Cell>
                  <Button size="1" variant="soft" asChild>
                    <Link href={`/print/slip/${s.employee.id}_${month}`}><FileText size={14} /> สลิป</Link>
                  </Button>
                </Table.Cell>
              </Table.Row>
            ))}
            <Table.Row style={{ fontWeight: 700 }}>
              <Table.RowHeaderCell>รวม</Table.RowHeaderCell>
              <Table.Cell justify="end">{sum((s) => s.employee.salary)}</Table.Cell>
              <Table.Cell justify="end">{sum((s) => s.employee.positionAllowance)}</Table.Cell>
              <Table.Cell justify="end">{sum((s) => s.commission)}</Table.Cell>
              <Table.Cell justify="end">{sum((s) => s.errorTotal)}</Table.Cell>
              <Table.Cell justify="end">{sum((s) => s.sso)}</Table.Cell>
              <Table.Cell justify="end">{sum((s) => s.advanceTotal)}</Table.Cell>
              <Table.Cell justify="end">{sum((s) => s.absentDeduction)}</Table.Cell>
              <Table.Cell justify="end">{sum((s) => s.net)}</Table.Cell>
              <Table.Cell />
            </Table.Row>
          </Table.Body>
        </Table.Root>
      </Card>
      <Text as="p" size="1" color="gray" mt="2">* หักผิดพลาดรายบุคคลถูกหักออกจากค่าคอมแล้ว (แสดงเพื่ออ้างอิง ไม่ได้หักซ้ำ)</Text>
    </>
  );
}
