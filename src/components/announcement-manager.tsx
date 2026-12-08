"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button, Text, TextArea, TextField } from "@radix-ui/themes";
import { deleteAnnouncement, postAnnouncement } from "@/app/(manager)/m/actions";
import { useConfirm } from "./confirm-provider";

type Item = { id: string; title: string; body: string; at: string };

export function AnnouncementManager({ items }: { items: Item[] }) {
  const router = useRouter();
  const confirm = useConfirm();
  const [pending, start] = useTransition();
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [error, setError] = useState("");

  const post = async () => {
    if (!(await confirm({ title: "ประกาศข่าวสารถึงพนักงานทุกคน?", description: "ข่าวจะแสดงที่หน้าหลักของแอปพนักงานทันที", confirmLabel: "ประกาศ" }))) return;
    start(async () => { const r = await postAnnouncement(title, body); if (r) setError(r); else { setError(""); setTitle(""); setBody(""); router.refresh(); } });
  };
  const remove = async (item: Item) => {
    if (!(await confirm({ title: `ลบข่าว "${item.title}"?`, description: "พนักงานจะไม่เห็นข่าวนี้อีก", confirmLabel: "ลบ", danger: true }))) return;
    start(async () => { const r = await deleteAnnouncement(item.id); if (r) setError(r); else router.refresh(); });
  };

  return (
    <>
      <div className="m-card">
        <strong>ประกาศใหม่</strong>
        <TextField.Root placeholder="หัวข้อ" maxLength={100} value={title} onChange={(e) => setTitle(e.target.value)} />
        <TextArea placeholder="รายละเอียด" rows={4} maxLength={2000} value={body} onChange={(e) => setBody(e.target.value)} />
        {error && <Text size="2" color="red" role="alert">{error}</Text>}
        <Button disabled={pending || !title.trim() || !body.trim()} onClick={post}>{pending ? "กำลังบันทึก…" : "ประกาศ"}</Button>
      </div>
      <div className="m-list">
        {items.length === 0 && <p className="m-empty">ยังไม่มีข่าว</p>}
        {items.map((a) => (
          <div key={a.id} className="m-card">
            <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}><strong>{a.title}</strong><Button size="1" color="red" variant="ghost" disabled={pending} onClick={() => remove(a)}>ลบ</Button></div>
            <span className="m-meta" style={{ whiteSpace: "pre-wrap" }}>{a.body}</span>
            <span className="m-meta">{a.at}</span>
          </div>
        ))}
      </div>
    </>
  );
}
