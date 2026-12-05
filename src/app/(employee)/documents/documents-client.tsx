"use client";

import { useState } from "react";
import Link from "next/link";
import { Box, Button, Card, Dialog, Flex, Heading, Select, Text, TextField } from "@radix-ui/themes";
import { FileText, Award, History, ChevronRight } from "lucide-react";
import { RequestBadge } from "@/components/status-badge";
import { thaiDate, thaiMonth } from "@/lib/format";
import { TODAY, type DocRequest } from "@/lib/mock";

const OLD_MONTHS = ["2026-05", "2026-04", "2026-03", "2026-02", "2026-01"];
const CERT_LABEL = { work: "หนังสือรับรองการทำงาน", salary: "หนังสือรับรองเงินเดือน" };

export function DocumentsClient({ employeeId, months, initialRequests }: { employeeId: string; months: string[]; initialRequests: DocRequest[] }) {
  const [reqs, setReqs] = useState(initialRequests);
  const [oldMonth, setOldMonth] = useState(OLD_MONTHS[0]);
  const [kind, setKind] = useState<"work" | "salary">("work");
  const [purpose, setPurpose] = useState("");

  type NewReq = { type: "slip"; month: string } | { type: "certificate"; kind: "work" | "salary"; purpose: string };
  const add = (r: NewReq) =>
    setReqs((x) => [{ ...r, id: crypto.randomUUID(), employeeId, createdAt: TODAY, status: "pending" } as DocRequest, ...x]);

  return (
    <Box px="4" pb="4">
      <Flex gap="2" mb="4">
        <Dialog.Root>
          <Dialog.Trigger><Button variant="soft" className="flex-1"><Award size={16} /> ขอหนังสือรับรอง</Button></Dialog.Trigger>
          <Dialog.Content maxWidth="420px">
            <Dialog.Title>ขอหนังสือรับรอง</Dialog.Title>
            <Flex direction="column" gap="3">
              <Select.Root value={kind} onValueChange={(v) => setKind(v as "work" | "salary")}>
                <Select.Trigger />
                <Select.Content>
                  <Select.Item value="work">{CERT_LABEL.work} (อายุงาน วันทำงาน)</Select.Item>
                  <Select.Item value="salary">{CERT_LABEL.salary}</Select.Item>
                </Select.Content>
              </Select.Root>
              <TextField.Root placeholder="นำไปใช้เพื่อ เช่น ยื่นกู้ธนาคาร" value={purpose} onChange={(e) => setPurpose(e.target.value)} />
              <Dialog.Close><Button onClick={() => { add({ type: "certificate", kind, purpose }); setPurpose(""); }}>ส่งคำขอ</Button></Dialog.Close>
            </Flex>
          </Dialog.Content>
        </Dialog.Root>

        <Dialog.Root>
          <Dialog.Trigger><Button variant="soft" color="gray" className="flex-1"><History size={16} /> ขอสลิปย้อนหลัง</Button></Dialog.Trigger>
          <Dialog.Content maxWidth="420px">
            <Dialog.Title>ขอสลิปย้อนหลัง</Dialog.Title>
            <Dialog.Description size="2" color="gray" mb="3">สลิป 6 เดือนล่าสุดเปิดได้ทันที เดือนที่เก่ากว่านั้นต้องรอแอดมินอนุมัติ</Dialog.Description>
            <Flex direction="column" gap="3">
              <Select.Root value={oldMonth} onValueChange={setOldMonth}>
                <Select.Trigger />
                <Select.Content>{OLD_MONTHS.map((m) => <Select.Item key={m} value={m}>{thaiMonth(m)}</Select.Item>)}</Select.Content>
              </Select.Root>
              <Dialog.Close><Button onClick={() => add({ type: "slip", month: oldMonth })}>ส่งคำขอ</Button></Dialog.Close>
            </Flex>
          </Dialog.Content>
        </Dialog.Root>
      </Flex>

      {reqs.length > 0 && (
        <>
          <Heading size="3" mb="2">คำขอเอกสาร</Heading>
          <Flex direction="column" gap="2" mb="4">
            {reqs.map((r) => {
              const title = r.type === "slip" ? `สลิป ${thaiMonth(r.month)}` : CERT_LABEL[r.kind];
              const href = r.type === "certificate" ? `/print/certificate/${employeeId}/${r.kind}` : null;
              return (
                <Card key={r.id}>
                  <Flex justify="between" align="center" gap="2">
                    <Box>
                      <Text as="p" size="2" weight="medium">{title}</Text>
                      <Text as="p" size="1" color="gray">ขอเมื่อ {thaiDate(r.createdAt)}{r.type === "certificate" && r.purpose && ` · ${r.purpose}`}</Text>
                    </Box>
                    {r.status === "approved" && href ? (
                      <Button size="1" asChild><Link href={href}>เปิด</Link></Button>
                    ) : (
                      <RequestBadge status={r.status} />
                    )}
                  </Flex>
                </Card>
              );
            })}
          </Flex>
        </>
      )}

      <Heading size="3" mb="2">สลิปเงินเดือน</Heading>
      <Flex direction="column" gap="2">
        {months.map((m) => (
          <Card key={m} asChild>
            <Link href={`/print/slip/${employeeId}_${m}`}>
              <Flex justify="between" align="center">
                <Flex gap="2" align="center"><FileText size={18} color="var(--accent-11)" /><Text size="2">{thaiMonth(m)}</Text></Flex>
                <ChevronRight size={18} color="var(--gray-9)" />
              </Flex>
            </Link>
          </Card>
        ))}
      </Flex>
    </Box>
  );
}
