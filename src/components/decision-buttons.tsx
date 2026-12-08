"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button, Dialog, Flex, Text, TextField } from "@radix-ui/themes";
import { useConfirm } from "./confirm-provider";

/** Approve / reject with the same safeguards as the dashboard: confirm before approving, optional reason when rejecting. */
export function DecisionButtons({ id, decide, approveLabel = "อนุมัติ", rejectLabel = "ไม่อนุมัติ", approveTitle = "อนุมัติรายการนี้?", approveHint = "พนักงานจะเห็นผลในแอปทันที และตัดสินใหม่ไม่ได้" }: {
  id: string; decide: (id: string, decision: "approved" | "rejected", note: string) => Promise<string>;
  approveLabel?: string; rejectLabel?: string; approveTitle?: string; approveHint?: string;
}) {
  const router = useRouter();
  const confirm = useConfirm();
  const [pending, start] = useTransition();
  const [rejecting, setRejecting] = useState(false);
  const [note, setNote] = useState("");
  const [error, setError] = useState("");

  const run = (decision: "approved" | "rejected", text = "") => start(async () => {
    setError("");
    const result = await decide(id, decision, text);
    if (result) { setError(result); return; }
    setRejecting(false); setNote(""); router.refresh();
  });

  return (
    <>
      <Flex gap="2">
        <Button style={{ flex: 1 }} disabled={pending} onClick={async () => { if (await confirm({ title: approveTitle, description: approveHint, confirmLabel: approveLabel })) run("approved"); }}>{approveLabel}</Button>
        <Button style={{ flex: 1 }} color="red" variant="soft" disabled={pending} onClick={() => { setError(""); setRejecting(true); }}>{rejectLabel}</Button>
      </Flex>
      {error && !rejecting && <Text size="2" color="red" role="alert">{error}</Text>}
      <Dialog.Root open={rejecting} onOpenChange={setRejecting}>
        <Dialog.Content maxWidth="400px">
          <Dialog.Title>{rejectLabel}</Dialog.Title>
          <Dialog.Description size="2" mb="3">ระบุเหตุผลให้พนักงานทราบ (ไม่บังคับ)</Dialog.Description>
          <TextField.Root value={note} maxLength={300} onChange={(e) => setNote(e.target.value)} placeholder="เช่น ช่วงนี้งานเยอะ" autoFocus />
          {error && <Text size="2" color="red" role="alert" as="p" mt="2">{error}</Text>}
          <Flex gap="3" mt="4" justify="end">
            <Button variant="soft" color="gray" onClick={() => setRejecting(false)}>ยกเลิก</Button>
            <Button color="red" disabled={pending} onClick={() => run("rejected", note)}>{pending ? "กำลังบันทึก…" : `ยืนยัน${rejectLabel}`}</Button>
          </Flex>
        </Dialog.Content>
      </Dialog.Root>
    </>
  );
}
