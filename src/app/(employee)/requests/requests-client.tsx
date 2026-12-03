"use client";

import { useState } from "react";
import { Box, Button, Card, Dialog, Flex, Select, Tabs, Text, TextField, Callout } from "@radix-ui/themes";
import { Info, Plus } from "lucide-react";
import { RequestBadge } from "@/components/status-badge";
import { baht, thaiDate } from "@/lib/format";
import { TODAY, type Advance } from "@/lib/mock";

type Leave = { id: string; type: string; from: string; to: string; reason: string; status: Advance["status"] };

export function RequestsClient({ initialAdvances }: { initialAdvances: Advance[] }) {
  const [advs, setAdvs] = useState(initialAdvances);
  const [leaves, setLeaves] = useState<Leave[]>([
    { id: "l1", type: "ลาป่วย", from: "2026-11-14", to: "2026-11-14", reason: "ไข้หวัด", status: "approved" },
  ]);
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [leave, setLeave] = useState({ type: "ลากิจ", from: TODAY, to: TODAY, reason: "" });

  return (
    <Box px="4">
      <Tabs.Root defaultValue="advance">
        <Tabs.List>
          <Tabs.Trigger value="advance">เบิกเงินล่วงหน้า</Tabs.Trigger>
          <Tabs.Trigger value="leave">ลางาน</Tabs.Trigger>
        </Tabs.List>

        <Tabs.Content value="advance">
          <Callout.Root my="3" size="1">
            <Callout.Icon><Info size={16} /></Callout.Icon>
            <Callout.Text>ยอดที่อนุมัติจะถูกหักจากเงินเดือนงวดนี้อัตโนมัติ</Callout.Text>
          </Callout.Root>
          <Dialog.Root>
            <Dialog.Trigger><Button className="w-full" size="3" mb="3"><Plus size={16} /> ขอเบิกเงิน</Button></Dialog.Trigger>
            <Dialog.Content maxWidth="420px">
              <Dialog.Title>ขอเบิกเงินล่วงหน้า</Dialog.Title>
              <Flex direction="column" gap="3">
                <TextField.Root type="number" inputMode="numeric" placeholder="จำนวนเงิน (บาท)" value={amount} onChange={(e) => setAmount(e.target.value)} />
                <TextField.Root placeholder="เหตุผล" value={note} onChange={(e) => setNote(e.target.value)} />
                <Dialog.Close>
                  <Button
                    disabled={!Number(amount)}
                    onClick={() => {
                      setAdvs((a) => [{ id: crypto.randomUUID(), employeeId: "", date: TODAY, amount: Number(amount), status: "pending", note }, ...a]);
                      setAmount(""); setNote("");
                    }}
                  >ส่งคำขอ</Button>
                </Dialog.Close>
              </Flex>
            </Dialog.Content>
          </Dialog.Root>
          <Flex direction="column" gap="2" pb="4">
            {advs.map((a) => (
              <Card key={a.id}>
                <Flex justify="between" align="center">
                  <Box>
                    <Text as="p" weight="bold">{baht(a.amount)} บาท</Text>
                    <Text as="p" size="1" color="gray">{thaiDate(a.date)}{a.note && ` · ${a.note}`}</Text>
                  </Box>
                  <RequestBadge status={a.status} />
                </Flex>
              </Card>
            ))}
          </Flex>
        </Tabs.Content>

        <Tabs.Content value="leave">
          <Dialog.Root>
            <Dialog.Trigger><Button className="w-full" size="3" my="3"><Plus size={16} /> ยื่นใบลา</Button></Dialog.Trigger>
            <Dialog.Content maxWidth="420px">
              <Dialog.Title>ยื่นใบลา</Dialog.Title>
              <Flex direction="column" gap="3">
                <Select.Root value={leave.type} onValueChange={(type) => setLeave({ ...leave, type })}>
                  <Select.Trigger />
                  <Select.Content>
                    {["ลากิจ", "ลาป่วย", "ลาพักร้อน"].map((t) => <Select.Item key={t} value={t}>{t}</Select.Item>)}
                  </Select.Content>
                </Select.Root>
                <Flex gap="2">
                  <TextField.Root type="date" value={leave.from} onChange={(e) => setLeave({ ...leave, from: e.target.value })} className="flex-1" />
                  <TextField.Root type="date" value={leave.to} onChange={(e) => setLeave({ ...leave, to: e.target.value })} className="flex-1" />
                </Flex>
                <TextField.Root placeholder="เหตุผล" value={leave.reason} onChange={(e) => setLeave({ ...leave, reason: e.target.value })} />
                <Dialog.Close>
                  <Button onClick={() => setLeaves((l) => [{ id: crypto.randomUUID(), ...leave, status: "pending" }, ...l])}>ส่งใบลา</Button>
                </Dialog.Close>
              </Flex>
            </Dialog.Content>
          </Dialog.Root>
          <Flex direction="column" gap="2" pb="4">
            {leaves.map((l) => (
              <Card key={l.id}>
                <Flex justify="between" align="center">
                  <Box>
                    <Text as="p" weight="bold">{l.type}</Text>
                    <Text as="p" size="1" color="gray">{thaiDate(l.from)}{l.to !== l.from && ` – ${thaiDate(l.to)}`}{l.reason && ` · ${l.reason}`}</Text>
                  </Box>
                  <RequestBadge status={l.status} />
                </Flex>
              </Card>
            ))}
          </Flex>
        </Tabs.Content>
      </Tabs.Root>
    </Box>
  );
}
