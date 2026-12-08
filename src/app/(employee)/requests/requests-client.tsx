"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Badge, Box, Button, Callout, Card, Dialog, Flex, Select, Tabs, Text, TextField } from "@radix-ui/themes";
import { Info, Plus } from "lucide-react";
import { RequestBadge } from "@/components/status-badge";
import { baht, thaiDate } from "@/lib/format";
import { submitAdvance, submitLeave, submitOt, submitPunchFix, type FormResult } from "./actions";

type Status = "pending" | "approved" | "rejected";
type LeaveRow = { id: string; type: string; from: string; to: string; days: number; reason: string; status: Status; note?: string };
type AdvanceRow = { hasProof?: boolean; id: string; date: string; amount: number; note?: string; status: Status; decisionNote?: string };

const LEAVE_LABEL: Record<string, string> = { annual: "ลาพักร้อน", sick: "ลาป่วย", personal: "ลากิจ", other: "ลาอื่นๆ" };

/** Runs a server action, shows its error, closes the dialog and refreshes the list on success. */
function useSubmit(onDone: () => void) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState("");
  const run = (action: () => Promise<FormResult>) =>
    start(async () => {
      setError("");
      const result = await action();
      if (!result.ok) return setError(result.error);
      onDone();
      router.refresh();
    });
  return { pending, error, run, clear: () => setError("") };
}

type Balance = { type: string; quota: number; used: number };

type FixRow = { id: string; date: string; checkIn: string; checkOut: string; reason: string; status: Status; decisionNote?: string };
type OtRow = { id: string; date: string; hours: number; reason: string; status: Status; decisionNote?: string };

export function RequestsClient({ today, salary, balances, leaves, advances, overtimes, fixes }: { today: string; salary: number; balances: Balance[]; leaves: LeaveRow[]; advances: AdvanceRow[]; overtimes: OtRow[]; fixes: FixRow[] }) {
  const [advOpen, setAdvOpen] = useState(false);
  const [leaveOpen, setLeaveOpen] = useState(false);
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [leave, setLeave] = useState({ type: "personal", startDate: today, endDate: today, reason: "" });
  const [leaveFile, setLeaveFile] = useState<File | null>(null);

  const adv = useSubmit(() => { setAdvOpen(false); setAmount(""); setNote(""); });
  const [otOpen, setOtOpen] = useState(false);
  const [ot, setOt] = useState({ date: today, hours: "1", reason: "" });
  const [fixOpen, setFixOpen] = useState(false);
  const [fix, setFix] = useState({ date: today, checkIn: "08:30", checkOut: "", reason: "" });
  const fixSub = useSubmit(() => { setFixOpen(false); setFix({ date: today, checkIn: "08:30", checkOut: "", reason: "" }); });
  const otSub = useSubmit(() => { setOtOpen(false); setOt({ date: today, hours: "1", reason: "" }); });
  const lv = useSubmit(() => { setLeaveOpen(false); setLeave({ type: "personal", startDate: today, endDate: today, reason: "" }); setLeaveFile(null); });

  return (
    <Box px="4">
      <Tabs.Root defaultValue="advance">
        <Tabs.List>
          <Tabs.Trigger value="advance">เบิกเงินล่วงหน้า</Tabs.Trigger>
          <Tabs.Trigger value="leave">ลางาน</Tabs.Trigger>
          <Tabs.Trigger value="ot">ขอ OT</Tabs.Trigger>
          <Tabs.Trigger value="fix">แก้เวลา</Tabs.Trigger>
        </Tabs.List>

        <Tabs.Content value="advance">
          <Callout.Root my="3" size="1">
            <Callout.Icon><Info size={16} /></Callout.Icon>
            <Callout.Text>ยอดที่อนุมัติจะถูกหักจากเงินเดือนงวดนี้อัตโนมัติ (เบิกได้ไม่เกิน {baht(salary)} บาทต่อเดือน)</Callout.Text>
          </Callout.Root>
          <Dialog.Root open={advOpen} onOpenChange={(o) => { setAdvOpen(o); adv.clear(); }}>
            <Dialog.Trigger><Button className="w-full" size="3" mb="3"><Plus size={16} /> ขอเบิกเงิน</Button></Dialog.Trigger>
            <Dialog.Content maxWidth="420px">
              <Dialog.Title>ขอเบิกเงินล่วงหน้า</Dialog.Title>
              <Flex direction="column" gap="3">
                <TextField.Root type="number" inputMode="numeric" min={100} step={100} placeholder="จำนวนเงิน (บาท)" value={amount} onChange={(e) => setAmount(e.target.value)} />
                <TextField.Root placeholder="เหตุผล" maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} />
                {adv.error && <Text size="2" color="red" role="alert">{adv.error}</Text>}
                <Button disabled={adv.pending || !Number(amount)} onClick={() => adv.run(() => submitAdvance({ amount: Number(amount), note }))}>
                  {adv.pending ? "กำลังส่ง…" : "ส่งคำขอ"}
                </Button>
              </Flex>
            </Dialog.Content>
          </Dialog.Root>
          <Flex direction="column" gap="2" pb="4">
            {advances.length === 0 && <Card><Text size="2" color="gray">ยังไม่มีรายการเบิก</Text></Card>}
            {advances.map((a) => (
              <Card key={a.id}>
                <Flex justify="between" align="center" gap="2">
                  <Box>
                    <Text as="p" weight="bold">{baht(a.amount)} บาท</Text>
                    <Text as="p" size="1" color="gray">{thaiDate(a.date)}{a.note && ` · ${a.note}`}</Text>
                    {a.decisionNote && <Text as="p" size="1" color="gray">หมายเหตุ: {a.decisionNote}</Text>}
                    {a.hasProof && <a href={`/requests/${a.id}/proof`} target="_blank" rel="noreferrer"><Text size="1" color="blue">📎 ดูสลิปโอนเงิน</Text></a>}
                  </Box>
                  <RequestBadge status={a.status} />
                </Flex>
              </Card>
            ))}
          </Flex>
        </Tabs.Content>

        <Tabs.Content value="ot">
          <Callout.Root my="3" size="1">
            <Callout.Icon><Info size={16} /></Callout.Icon>
            <Callout.Text>คำขอ OT ที่อนุมัติแล้วจะถูกคิดเป็นค่าล่วงเวลาในสลิปเงินเดือนของเดือนที่ทำ OT</Callout.Text>
          </Callout.Root>
          <Dialog.Root open={otOpen} onOpenChange={(o) => { setOtOpen(o); otSub.clear(); }}>
            <Dialog.Trigger><Button className="w-full" size="3" mb="3"><Plus size={16} /> ขอทำ OT</Button></Dialog.Trigger>
            <Dialog.Content maxWidth="420px">
              <Dialog.Title>ขอทำงานล่วงเวลา (OT)</Dialog.Title>
              <Flex direction="column" gap="3">
                <TextField.Root type="date" value={ot.date} onChange={(e) => setOt({ ...ot, date: e.target.value })} />
                <TextField.Root type="number" inputMode="decimal" min={0.5} max={12} step={0.5} placeholder="จำนวนชั่วโมง" value={ot.hours} onChange={(e) => setOt({ ...ot, hours: e.target.value })} />
                <TextField.Root placeholder="งานที่ทำ" maxLength={300} value={ot.reason} onChange={(e) => setOt({ ...ot, reason: e.target.value })} />
                {otSub.error && <Text size="2" color="red" role="alert">{otSub.error}</Text>}
                <Button disabled={otSub.pending || !Number(ot.hours)} onClick={() => otSub.run(() => submitOt({ date: ot.date, hours: Number(ot.hours), reason: ot.reason }))}>{otSub.pending ? "กำลังส่ง…" : "ส่งคำขอ"}</Button>
              </Flex>
            </Dialog.Content>
          </Dialog.Root>
          <Flex direction="column" gap="2" pb="4">
            {overtimes.length === 0 && <Card><Text size="2" color="gray">ยังไม่มีคำขอ OT</Text></Card>}
            {overtimes.map((o) => (
              <Card key={o.id}>
                <Flex justify="between" align="center" gap="2">
                  <Box>
                    <Text as="p" weight="bold">{o.hours} ชั่วโมง</Text>
                    <Text as="p" size="1" color="gray">{thaiDate(o.date)}{o.reason && ` · ${o.reason}`}</Text>
                    {o.decisionNote && <Text as="p" size="1" color="gray">หมายเหตุ: {o.decisionNote}</Text>}
                  </Box>
                  <RequestBadge status={o.status} />
                </Flex>
              </Card>
            ))}
          </Flex>
        </Tabs.Content>

        <Tabs.Content value="fix">
          <Callout.Root my="3" size="1">
            <Callout.Icon><Info size={16} /></Callout.Icon>
            <Callout.Text>ลืมสแกนหรือเวลาผิด? ส่งคำขอให้ HR แก้ไขเวลาเข้า-ออกงานย้อนหลังได้ไม่เกิน 30 วัน</Callout.Text>
          </Callout.Root>
          <Dialog.Root open={fixOpen} onOpenChange={(o) => { setFixOpen(o); fixSub.clear(); }}>
            <Dialog.Trigger><Button className="w-full" size="3" mb="3"><Plus size={16} /> ขอแก้ไขเวลา</Button></Dialog.Trigger>
            <Dialog.Content maxWidth="420px">
              <Dialog.Title>ขอแก้ไขเวลาลงเวลา</Dialog.Title>
              <Flex direction="column" gap="3">
                <TextField.Root type="date" max={today} value={fix.date} onChange={(e) => setFix({ ...fix, date: e.target.value })} />
                <label><Text size="1" color="gray">เวลาเข้างานที่ถูกต้อง</Text><TextField.Root type="time" value={fix.checkIn} onChange={(e) => setFix({ ...fix, checkIn: e.target.value })} /></label>
                <label><Text size="1" color="gray">เวลาออกงานที่ถูกต้อง (ถ้ามี)</Text><TextField.Root type="time" value={fix.checkOut} onChange={(e) => setFix({ ...fix, checkOut: e.target.value })} /></label>
                <TextField.Root placeholder="เหตุผล เช่น ลืมสแกนเข้างาน" maxLength={300} value={fix.reason} onChange={(e) => setFix({ ...fix, reason: e.target.value })} />
                {fixSub.error && <Text size="2" color="red" role="alert">{fixSub.error}</Text>}
                <Button disabled={fixSub.pending || !fix.checkIn} onClick={() => fixSub.run(() => submitPunchFix({ date: fix.date, checkIn: fix.checkIn, checkOut: fix.checkOut, reason: fix.reason }))}>{fixSub.pending ? "กำลังส่ง…" : "ส่งคำขอ"}</Button>
              </Flex>
            </Dialog.Content>
          </Dialog.Root>
          <Flex direction="column" gap="2" pb="4">
            {fixes.length === 0 && <Card><Text size="2" color="gray">ยังไม่มีคำขอแก้ไขเวลา</Text></Card>}
            {fixes.map((o) => (
              <Card key={o.id}>
                <Flex justify="between" align="center" gap="2">
                  <Box>
                    <Text as="p" weight="bold">{o.checkIn}{o.checkOut && `–${o.checkOut}`}</Text>
                    <Text as="p" size="1" color="gray">{o.date && thaiDate(o.date)}{o.reason && ` · ${o.reason}`}</Text>
                    {o.decisionNote && <Text as="p" size="1" color="gray">หมายเหตุ: {o.decisionNote}</Text>}
                  </Box>
                  <RequestBadge status={o.status} />
                </Flex>
              </Card>
            ))}
          </Flex>
        </Tabs.Content>

        <Tabs.Content value="leave">
          <Card mt="3">
            <Text size="2" weight="bold">สิทธิ์วันลาปีนี้</Text>
            <Flex direction="column" gap="2" mt="2">
              {balances.map((b) => {
                const left = Math.max(0, b.quota - b.used);
                const out = b.quota > 0 && left === 0;
                const low = b.quota > 0 && !out && (left <= 1 || left / b.quota <= 0.2);
                return (
                  <Flex key={b.type} justify="between" align="center" gap="2">
                    <Text size="2">{LEAVE_LABEL[b.type]}</Text>
                    <Flex align="center" gap="2">
                      {out && <Badge color="red" variant="solid">หมดแล้ว</Badge>}
                      {low && <Badge color="red">ใกล้หมด</Badge>}
                      <Text size="2" color={out || low ? "red" : "gray"} weight={out || low ? "bold" : "regular"}>
                        {b.quota === 0 ? `ใช้ไป ${b.used} วัน (ไม่จำกัด)` : `เหลือ ${left} / ${b.quota} วัน`}
                      </Text>
                    </Flex>
                  </Flex>
                );
              })}
            </Flex>
            <Text size="1" color="gray" as="p" mt="2">นับรวมใบลาที่รออนุมัติ</Text>
          </Card>
          <Dialog.Root open={leaveOpen} onOpenChange={(o) => { setLeaveOpen(o); lv.clear(); }}>
            <Dialog.Trigger><Button className="w-full" size="3" my="3"><Plus size={16} /> ยื่นใบลา</Button></Dialog.Trigger>
            <Dialog.Content maxWidth="420px">
              <Dialog.Title>ยื่นใบลา</Dialog.Title>
              <Flex direction="column" gap="3">
                <Select.Root value={leave.type} onValueChange={(type) => setLeave({ ...leave, type })}>
                  <Select.Trigger />
                  <Select.Content>
                    {Object.entries(LEAVE_LABEL).map(([k, t]) => <Select.Item key={k} value={k}>{t}</Select.Item>)}
                  </Select.Content>
                </Select.Root>
                <Flex gap="2">
                  <TextField.Root type="date" value={leave.startDate} onChange={(e) => setLeave({ ...leave, startDate: e.target.value, endDate: e.target.value > leave.endDate ? e.target.value : leave.endDate })} className="flex-1" />
                  <TextField.Root type="date" value={leave.endDate} min={leave.startDate} onChange={(e) => setLeave({ ...leave, endDate: e.target.value })} className="flex-1" />
                </Flex>
                <TextField.Root placeholder="เหตุผล" maxLength={300} value={leave.reason} onChange={(e) => setLeave({ ...leave, reason: e.target.value })} />
                {leave.type === "sick" && (
                  <label>
                    <Text as="div" size="2" mb="1">แนบใบรับรองแพทย์ (ถ้ามี) · JPG, PNG, PDF ไม่เกิน 4 MB</Text>
                    <input type="file" accept="image/jpeg,image/png,image/webp,application/pdf" onChange={(e) => setLeaveFile(e.target.files?.[0] ?? null)} />
                  </label>
                )}
                {lv.error && <Text size="2" color="red" role="alert">{lv.error}</Text>}
                <Button disabled={lv.pending} onClick={() => lv.run(() => {
                  const fd = new FormData();
                  for (const [k, v] of Object.entries(leave)) fd.set(k, v);
                  if (leave.type === "sick" && leaveFile) fd.set("file", leaveFile);
                  return submitLeave(fd);
                })}>{lv.pending ? "กำลังส่ง…" : "ส่งใบลา"}</Button>
              </Flex>
            </Dialog.Content>
          </Dialog.Root>
          <Flex direction="column" gap="2" pb="4">
            {leaves.length === 0 && <Card><Text size="2" color="gray">ยังไม่มีใบลา</Text></Card>}
            {leaves.map((l) => (
              <Card key={l.id}>
                <Flex justify="between" align="center" gap="2">
                  <Box>
                    <Text as="p" weight="bold">{LEAVE_LABEL[l.type] ?? l.type} · {l.days} วัน</Text>
                    <Text as="p" size="1" color="gray">{thaiDate(l.from)}{l.to !== l.from && ` – ${thaiDate(l.to)}`}{l.reason && ` · ${l.reason}`}</Text>
                    {l.note && <Text as="p" size="1" color="gray">หมายเหตุ: {l.note}</Text>}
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
