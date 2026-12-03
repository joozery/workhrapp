"use client";

import { useState } from "react";
import Link from "next/link";
import { Button, Card, Flex, Heading, Table, Text } from "@radix-ui/themes";
import { RequestBadge } from "@/components/status-badge";
import { getEmployee, type Advance, type DocRequest } from "@/lib/mock";
import { baht, thaiDate, thaiMonth } from "@/lib/format";

type Status = DocRequest["status"];

function Actions({ status, onSet, href }: { status: Status; onSet: (s: Status) => void; href?: string }) {
  if (status !== "pending")
    return (
      <Flex gap="2" align="center">
        <RequestBadge status={status} />
        {status === "approved" && href && <Button size="1" variant="soft" asChild><Link href={href}>เปิดเอกสาร</Link></Button>}
      </Flex>
    );
  return (
    <Flex gap="2">
      <Button size="1" onClick={() => onSet("approved")}>อนุมัติ</Button>
      <Button size="1" color="red" variant="soft" onClick={() => onSet("rejected")}>ไม่อนุมัติ</Button>
    </Flex>
  );
}

export function RequestsAdminClient({ initialDocs, initialAdvances }: { initialDocs: DocRequest[]; initialAdvances: Advance[] }) {
  const [docs, setDocs] = useState(initialDocs);
  const [advs, setAdvs] = useState(initialAdvances);

  return (
    <Flex direction="column" gap="4">
      <Card style={{ overflowX: "auto" }}>
        <Heading size="3" mb="2">เอกสาร</Heading>
        <Table.Root size="1">
          <Table.Body>
            {docs.map((r) => (
              <Table.Row key={r.id}>
                <Table.Cell>{getEmployee(r.employeeId).firstName}</Table.Cell>
                <Table.Cell>
                  {r.type === "slip" ? `สลิปย้อนหลัง ${thaiMonth(r.month)}` : r.kind === "salary" ? "หนังสือรับรองเงินเดือน" : "หนังสือรับรองการทำงาน"}
                  {r.type === "certificate" && <Text color="gray"> · {r.purpose}</Text>}
                </Table.Cell>
                <Table.Cell>{thaiDate(r.createdAt)}</Table.Cell>
                <Table.Cell>
                  <Actions
                    status={r.status}
                    href={r.type === "certificate" ? `/print/certificate/${r.employeeId}/${r.kind}` : undefined}
                    onSet={(s) => setDocs((d) => d.map((x) => (x.id === r.id ? { ...x, status: s } : x)))}
                  />
                </Table.Cell>
              </Table.Row>
            ))}
          </Table.Body>
        </Table.Root>
      </Card>

      <Card style={{ overflowX: "auto" }}>
        <Heading size="3" mb="2">เบิกเงินล่วงหน้า</Heading>
        <Table.Root size="1">
          <Table.Body>
            {advs.map((a) => (
              <Table.Row key={a.id}>
                <Table.Cell>{getEmployee(a.employeeId).firstName}</Table.Cell>
                <Table.Cell>{baht(a.amount)} บาท{a.note && <Text color="gray"> · {a.note}</Text>}</Table.Cell>
                <Table.Cell>{thaiDate(a.date)}</Table.Cell>
                <Table.Cell>
                  <Actions status={a.status} onSet={(s) => setAdvs((d) => d.map((x) => (x.id === a.id ? { ...x, status: s } : x)))} />
                </Table.Cell>
              </Table.Row>
            ))}
          </Table.Body>
        </Table.Root>
      </Card>
    </Flex>
  );
}
