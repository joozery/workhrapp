"use client";

import { useState, useTransition, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Button, Text } from "@radix-ui/themes";
import { useConfirm, type ConfirmOptions } from "./confirm-provider";

/** Mobile form shell: confirm → run server action → go to `done` (or stay and show a saved note). */
export function MForm({ action, done, confirm: ask, submitLabel = "บันทึก", children }: {
  action: (data: FormData) => Promise<string>; done?: string; confirm?: ConfirmOptions; submitLabel?: string; children: ReactNode;
}) {
  const router = useRouter();
  const confirm = useConfirm();
  const [pending, start] = useTransition();
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  return (
    <form
      className="m-form"
      onSubmit={async (e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        if (ask && !(await confirm(ask))) return;
        start(async () => {
          const r = await action(data);
          if (r) { setError(r); setSaved(false); return; }
          setError("");
          if (done) { router.push(done); router.refresh(); } else { setSaved(true); router.refresh(); }
        });
      }}
    >
      {children}
      {error && <Text size="2" color="red" role="alert">{error}</Text>}
      {saved && <Text size="2" color="green" role="status">บันทึกแล้ว</Text>}
      <Button size="3" disabled={pending}>{pending ? "กำลังบันทึก…" : submitLabel}</Button>
    </form>
  );
}

export const Field = ({ label, children }: { label: string; children: ReactNode }) => <label className="m-field"><span>{label}</span>{children}</label>;
