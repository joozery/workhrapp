"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Badge, Box, Button, Card, Dialog, Flex, Tabs, Text, TextArea, TextField } from "@radix-ui/themes";
import { useConfirm } from "@/components/confirm-provider";
import { thaiDate } from "@/lib/format";
import { saveDailyReport, setTaskStatus, type FormResult } from "./actions";

type Task = { id: string; title: string; description: string; priority: string; dueDate: string; status: "todo" | "doing" | "submitted" | "done"; reviewNote?: string; overdue: boolean };
type Report = { id: string; date: string; text: string; hasFile: boolean; fileName?: string };

const STATUS: Record<Task["status"], { label: string; color: "gray" | "blue" | "amber" | "green" }> = { todo: { label: "รอเริ่ม", color: "gray" }, doing: { label: "กำลังทำ", color: "blue" }, submitted: { label: "รอตรวจ", color: "amber" }, done: { label: "เสร็จแล้ว", color: "green" } };
const PRIORITY: Record<string, { label: string; color: "gray" | "blue" | "orange" | "red" }> = { low: { label: "ต่ำ", color: "gray" }, normal: { label: "ปกติ", color: "blue" }, high: { label: "สูง", color: "orange" }, urgent: { label: "ด่วน", color: "red" } };

function useRun() {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState("");
  const run = (action: () => Promise<FormResult>, done?: () => void) => start(async () => {
    setError("");
    const r = await action();
    if (!r.ok) return setError(r.error);
    done?.();
    router.refresh();
  });
  return { pending, error, run, clear: () => setError("") };
}

export function TasksClient({ today, tasks, reports }: { today: string; tasks: Task[]; reports: Report[] }) {
  const confirm = useConfirm();
  const t = useRun();
  const [submitFor, setSubmitFor] = useState<Task | null>(null);
  const [note, setNote] = useState("");
  const r = useRun();
  const todays = reports.find((x) => x.date === today);
  const [text, setText] = useState(todays?.text ?? "");
  const [file, setFile] = useState<File | null>(null);

  return (
    <Box px="4">
      <Tabs.Root defaultValue="tasks">
        <Tabs.List>
          <Tabs.Trigger value="tasks">งาน ({tasks.filter((x) => x.status !== "done").length})</Tabs.Trigger>
          <Tabs.Trigger value="report">รายงานประจำวัน</Tabs.Trigger>
        </Tabs.List>

        <Tabs.Content value="tasks">
          <Flex direction="column" gap="2" py="3" pb="6">
            {tasks.length === 0 && <Card><Text size="2" color="gray">ยังไม่มีงานที่ได้รับมอบหมาย</Text></Card>}
            {t.error && <Text size="2" color="red" role="alert">{t.error}</Text>}
            {tasks.map((x) => (
              <Card key={x.id}>
                <Flex justify="between" align="start" gap="2">
                  <Box>
                    <Text as="p" weight="bold">{x.title}</Text>
                    {x.description && <Text as="p" size="2" color="gray">{x.description}</Text>}
                    <Text as="p" size="1" color={x.overdue ? "red" : "gray"} mt="1">ส่งภายใน {thaiDate(x.dueDate)}{x.overdue && " · เกินกำหนด"}</Text>
                    {x.reviewNote && <Text as="p" size="1" color="gray">หมายเหตุจากผู้ตรวจ: {x.reviewNote}</Text>}
                  </Box>
                  <Flex direction="column" gap="1" align="end">
                    <Badge color={STATUS[x.status].color}>{STATUS[x.status].label}</Badge>
                    <Badge variant="soft" color={PRIORITY[x.priority]?.color ?? "gray"}>{PRIORITY[x.priority]?.label ?? x.priority}</Badge>
                  </Flex>
                </Flex>
                {x.status === "todo" && <Button mt="3" size="2" disabled={t.pending} onClick={async () => { if (await confirm({ title: `เริ่มทำงาน "${x.title}"?`, confirmLabel: "เริ่มทำ" })) t.run(() => setTaskStatus(x.id, "doing", "")); }}>เริ่มทำ</Button>}
                {x.status === "doing" && <Button mt="3" size="2" onClick={() => { setSubmitFor(x); setNote(""); t.clear(); }}>ส่งงาน</Button>}
              </Card>
            ))}
          </Flex>
        </Tabs.Content>

        <Tabs.Content value="report">
          <Flex direction="column" gap="3" py="3" pb="6">
            <Card>
              <Text as="p" weight="bold" mb="2">รายงานวันนี้ · {thaiDate(today)}</Text>
              <Flex direction="column" gap="2">
                <TextArea rows={5} maxLength={1500} placeholder="สรุปสิ่งที่ทำวันนี้" value={text} onChange={(e) => setText(e.target.value)} />
                <label>
                  <Text as="div" size="2" mb="1">แนบรูปหรือไฟล์ (ถ้ามี) · JPG, PNG, PDF ไม่เกิน 4 MB{todays?.hasFile && ` · มีไฟล์แล้ว: ${todays.fileName}`}</Text>
                  <input type="file" accept="image/jpeg,image/png,image/webp,application/pdf" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
                </label>
                {r.error && <Text size="2" color="red" role="alert">{r.error}</Text>}
                <Button disabled={r.pending || text.trim().length < 3} onClick={async () => { if (!(await confirm({ title: todays ? "อัปเดตรายงานวันนี้?" : "ส่งรายงานประจำวัน?", confirmLabel: "ยืนยัน" }))) return; r.run(() => {
                  const fd = new FormData();
                  fd.set("text", text);
                  if (file) fd.set("file", file);
                  return saveDailyReport(fd);
                }, () => setFile(null)); }}>{r.pending ? "กำลังบันทึก…" : todays ? "อัปเดตรายงาน" : "ส่งรายงาน"}</Button>
              </Flex>
            </Card>
            {reports.filter((x) => x.date !== today).map((x) => (
              <Card key={x.id}>
                <Text as="p" size="1" color="gray">{thaiDate(x.date)}{x.hasFile && ` · 📎 ${x.fileName}`}</Text>
                <Text as="p" size="2">{x.text}</Text>
              </Card>
            ))}
          </Flex>
        </Tabs.Content>
      </Tabs.Root>

      <Dialog.Root open={submitFor !== null} onOpenChange={(o) => !o && setSubmitFor(null)}>
        <Dialog.Content maxWidth="420px">
          <Dialog.Title>ส่งงาน</Dialog.Title>
          <Text as="p" size="2" color="gray" mb="3">{submitFor?.title}</Text>
          <Flex direction="column" gap="3">
            <TextField.Root placeholder="สรุปผลงานที่ทำ (ไม่ใส่ก็ได้)" maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} />
            {t.error && <Text size="2" color="red" role="alert">{t.error}</Text>}
            <Button disabled={t.pending} onClick={async () => { if (submitFor && await confirm({ title: "ส่งงานให้หัวหน้าตรวจ?", description: "ส่งแล้วแก้ไขไม่ได้จนกว่าจะถูกตีกลับ", confirmLabel: "ส่งงาน" })) t.run(() => setTaskStatus(submitFor.id, "submitted", note), () => setSubmitFor(null)); }}>{t.pending ? "กำลังส่ง…" : "ส่งให้ตรวจ"}</Button>
          </Flex>
        </Dialog.Content>
      </Dialog.Root>
    </Box>
  );
}
