"use client";

import { Paperclip } from "lucide-react";
import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button, Text } from "@radix-ui/themes";
import { attachProof } from "@/app/(manager)/m/admin-actions";

export function ProofUpload({ id, has }: { id: string; has: boolean }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [pending, start] = useTransition();
  const [error, setError] = useState("");
  return (
    <>
      <input ref={input} type="file" accept="image/jpeg,image/png,image/webp,application/pdf" hidden onChange={(e) => {
        const file = e.target.files?.[0]; e.target.value = "";
        if (!file) return;
        const data = new FormData(); data.set("id", id); data.set("file", file);
        start(async () => { const r = await attachProof(data); if (r) setError(r); else { setError(""); router.refresh(); } });
      }} />
      <Button variant="soft" disabled={pending} onClick={() => input.current?.click()}><Paperclip size={16} />{pending ? "กำลังอัปโหลด…" : has ? "เปลี่ยนสลิปโอน" : "แนบสลิปโอน"}</Button>
      {error && <Text size="2" color="red" role="alert">{error}</Text>}
    </>
  );
}
