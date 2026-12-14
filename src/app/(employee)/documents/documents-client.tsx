"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useConfirm } from "@/components/confirm-provider";
import { useRouter } from "next/navigation";
import { Box, Button, Card, Dialog, Flex, Heading, Select, Tabs, Text, TextField } from "@radix-ui/themes";
import { FileText, Award, History, ChevronRight } from "lucide-react";
import { RequestBadge } from "@/components/status-badge";
import { thaiDate, thaiMonth } from "@/lib/format";
import { submitCertificate, submitSlipRequest, type FormResult } from "../requests/actions";

export type DocRequest = {
  id: string; status: "pending" | "approved" | "rejected"; createdAt: string; note?: string;
} & ({ type: "slip"; month: string } | { type: "certificate"; kind: "work" | "salary"; purpose: string });

const CERT_LABEL = { work: "หนังสือรับรองการทำงาน", salary: "หนังสือรับรองเงินเดือน" };

export function DocumentsClient({ months, requestable, requests, branchName, certificateTitles, initialTab }: { initialTab: "slip" | "certificate"; months: string[]; requestable: string[]; requests: DocRequest[]; branchName: string; certificateTitles: { work: string; salary: string } }) {
  const router = useRouter();
  const confirm = useConfirm();
  const [pending, start] = useTransition();
  const [error, setError] = useState("");
  const [certOpen, setCertOpen] = useState(false);
  const [slipOpen, setSlipOpen] = useState(false);
  const [oldMonth, setOldMonth] = useState(requestable[0] ?? "");
  const [kind, setKind] = useState<"work" | "salary">("work");
  const [purpose, setPurpose] = useState("");

  const send = (action: () => Promise<FormResult>, done: () => void) =>
    start(async () => {
      setError("");
      const result = await action();
      if (!result.ok) return setError(result.error);
      done();
      router.refresh();
    });

  const slipReqs = requests.filter((r) => r.type === "slip");
  const certReqs = requests.filter((r) => r.type === "certificate");
  const reqList = (list: DocRequest[]) => list.length > 0 && (
    <>
      <Heading size="3" mb="2">คำขอ</Heading>
      <Flex direction="column" gap="2" mb="4">
            {list.map((r) => {
    const title = r.type === "slip" ? `สลิป ${thaiMonth(r.month)}` : CERT_LABEL[r.kind];
    const href = r.type === "certificate" ? `/print/certificate/${r.kind}?request=${encodeURIComponent(r.id)}` : r.type === "slip" ? `/print/slip/${r.month}` : null;
    return (
      <Card key={r.id}>
        <Flex justify="between" align="center" gap="2">
          <Box>
            <Text as="p" size="2" weight="medium">{title}</Text>
            <Text as="p" size="1" color="gray">ขอเมื่อ {thaiDate(r.createdAt)}{r.type === "certificate" && r.purpose && ` · ${r.purpose}`}</Text>
            {r.note && <Text as="p" size="1" color="gray">หมายเหตุ: {r.note}</Text>}
          </Box>
          {r.status === "approved" && href && r.type === "slip" && !months.includes(r.month) ? (
            <Text size="1" color="gray" align="right">อนุมัติแล้ว<br />รอปิดงวดเงินเดือน</Text>
          ) : r.status === "approved" && href ? (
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
  );

  return (
    <Box px="4" pb="4">
      <Tabs.Root key={initialTab} defaultValue={initialTab}>
        <Tabs.List>
          <Tabs.Trigger value="slip">สลิปเงินเดือน</Tabs.Trigger>
          <Tabs.Trigger value="certificate">หนังสือรับรอง</Tabs.Trigger>
        </Tabs.List>

        <Box pt="4">
          <Tabs.Content value="slip">
            <Flex gap="2" mb="4">
        <Dialog.Root open={slipOpen} onOpenChange={(o) => { setSlipOpen(o); setError(""); }}>
          <Dialog.Trigger><Button variant="soft" color="gray" className="flex-1"><History size={16} /> ขอสลิปย้อนหลัง</Button></Dialog.Trigger>
          <Dialog.Content maxWidth="420px">
            <Dialog.Title>ขอสลิปย้อนหลัง</Dialog.Title>
            <Dialog.Description size="2" color="gray" mb="3">สลิป 6 เดือนล่าสุดเปิดได้ทันที เดือนที่เก่ากว่านั้นต้องรอแอดมินอนุมัติ</Dialog.Description>
            <Flex direction="column" gap="3">
              <Select.Root value={oldMonth} onValueChange={setOldMonth}>
                <Select.Trigger />
                <Select.Content>{requestable.map((m) => <Select.Item key={m} value={m}>{thaiMonth(m)}</Select.Item>)}</Select.Content>
              </Select.Root>
              {error && <Text size="2" color="red" role="alert">{error}</Text>}
              <Button disabled={pending || !oldMonth} onClick={async () => { if (await confirm({ title: "ส่งคำขอสลิปย้อนหลัง?", description: `เดือน ${oldMonth}`, confirmLabel: "ส่งคำขอ" })) send(() => submitSlipRequest({ month: oldMonth }), () => setSlipOpen(false)); }}>{pending ? "กำลังส่ง…" : "ส่งคำขอ"}</Button>
            </Flex>
          </Dialog.Content>
        </Dialog.Root>
            </Flex>
            {reqList(slipReqs)}
            <Heading size="3" mb="2">สลิปที่เปิดได้</Heading>
      <Flex direction="column" gap="2">
        {months.length === 0 && <Card><Text size="2" color="gray">ยังไม่มีสลิป สลิปจะแสดงเมื่อฝ่ายบุคคลปิดรอบเงินเดือน</Text></Card>}
        {months.map((m) => (
          <Card key={m} asChild>
            <Link href={`/print/slip/${m}`}>
              <Flex justify="between" align="center">
                <Flex gap="2" align="center"><FileText size={18} color="var(--accent-11)" /><Text size="2">{thaiMonth(m)}</Text></Flex>
                <ChevronRight size={18} color="var(--gray-9)" />
              </Flex>
            </Link>
          </Card>
        ))}
      </Flex>
          </Tabs.Content>

          <Tabs.Content value="certificate">
            <Flex gap="2" mb="4">
        <Dialog.Root open={certOpen} onOpenChange={(o) => { setCertOpen(o); setError(""); }}>
          <Dialog.Trigger><Button variant="soft" className="flex-1"><Award size={16} /> ขอหนังสือรับรอง</Button></Dialog.Trigger>
          <Dialog.Content maxWidth="420px">
            <Dialog.Title>ขอหนังสือรับรอง</Dialog.Title>
            {branchName && <Dialog.Description size="2" color="gray" mb="3">แบบเอกสารจะเลือกตามสาขา {branchName}</Dialog.Description>}
            <Flex direction="column" gap="3">
              <Select.Root value={kind} onValueChange={(v) => setKind(v as "work" | "salary")}>
                <Select.Trigger />
                <Select.Content>
                  <Select.Item value="work">{certificateTitles.work}</Select.Item>
                  <Select.Item value="salary">{certificateTitles.salary}</Select.Item>
                </Select.Content>
              </Select.Root>
              <TextField.Root placeholder="นำไปใช้เพื่อ เช่น ยื่นกู้ธนาคาร" value={purpose} onChange={(e) => setPurpose(e.target.value)} />
              {error && <Text size="2" color="red" role="alert">{error}</Text>}
              <Button disabled={pending} onClick={async () => { if (await confirm({ title: `ส่งคำขอหนังสือรับรอง${kind === "work" ? "การทำงาน" : "เงินเดือน"}?`, description: "HR จะพิจารณาและแจ้งผลในแอป", confirmLabel: "ส่งคำขอ" })) send(() => submitCertificate({ certKind: kind, purpose }), () => { setCertOpen(false); setPurpose(""); }); }}>{pending ? "กำลังส่ง…" : "ส่งคำขอ"}</Button>
            </Flex>
          </Dialog.Content>
        </Dialog.Root>

            </Flex>
            {reqList(certReqs)}
            {certReqs.length === 0 && <Card><Text size="2" color="gray">ยังไม่มีคำขอหนังสือรับรอง กดปุ่มด้านบนเพื่อขอ HR จะพิจารณาและแจ้งผลในแอป</Text></Card>}
          </Tabs.Content>
        </Box>
      </Tabs.Root>
    </Box>
  );
}
