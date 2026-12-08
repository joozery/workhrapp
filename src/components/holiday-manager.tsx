"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@radix-ui/themes";
import { deleteHoliday, saveHoliday } from "@/app/(manager)/m/manage-actions";
import { useConfirm } from "./confirm-provider";
import { Field, MForm } from "./m-form";

const fmt = (iso: string) => new Intl.DateTimeFormat("th-TH", { dateStyle: "long" }).format(new Date(`${iso}T00:00:00`));

export function HolidayManager({ items, today }: { items: { date: string; name: string }[]; today: string }) {
  const router = useRouter();
  const confirm = useConfirm();
  const [pending, start] = useTransition();
  const [error, setError] = useState("");
  const remove = async (h: { date: string; name: string }) => {
    if (!(await confirm({ title: `ลบวันหยุด "${h.name}"?`, description: "ปฏิทินของพนักงานจะเปลี่ยนตาม", confirmLabel: "ลบ", danger: true }))) return;
    start(async () => { const r = await deleteHoliday(h.date); if (r) setError(r); else router.refresh(); });
  };
  return (
    <>
      <div className="m-card">
        <strong>เพิ่มวันหยุด</strong>
        <MForm action={saveHoliday} submitLabel="เพิ่มวันหยุด" confirm={{ title: "เพิ่มวันหยุดบริษัท?", description: "ไม่นับเป็นวันขาดงานของพนักงานทุกคน" }}>
          <div className="m-row2"><Field label="วันที่"><input type="date" name="date" required /></Field><Field label="ชื่อวันหยุด"><input name="name" maxLength={80} required /></Field></div>
        </MForm>
      </div>
      {error && <p className="m-meta" role="alert" style={{ color: "#b42318" }}>{error}</p>}
      <div className="m-list">
        {items.length === 0 && <p className="m-empty">ยังไม่มีวันหยุด</p>}
        {items.map((h) => (
          <div key={h.date} className="m-row" style={h.date < today ? { opacity: 0.55 } : undefined}>
            <div className="m-grow"><div className="m-name">{h.name}</div><div className="m-meta">{fmt(h.date)}</div></div>
            <Button size="1" color="red" variant="ghost" disabled={pending} onClick={() => remove(h)}>ลบ</Button>
          </div>
        ))}
      </div>
    </>
  );
}
