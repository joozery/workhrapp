"use client";

import { Camera, Trash2 } from "lucide-react";
import { useRef, useState, useTransition } from "react";
import { useConfirm } from "@/components/confirm-provider";
import { removeAvatar, setAvatar } from "@/app/(employee)/profile/avatar-actions";

const SIZE = 512;

/** Centre-crops to a square and downsizes in the browser, so phone photos (often 5+ MB) always fit the upload limit. */
async function squareJpeg(file: File): Promise<File> {
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  const side = Math.min(bitmap.width, bitmap.height);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = SIZE;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("เบราว์เซอร์ไม่รองรับการย่อรูป");
  ctx.drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side, 0, 0, SIZE, SIZE);
  const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", 0.86));
  if (!blob) throw new Error("แปลงรูปไม่สำเร็จ");
  return new File([blob], "avatar.jpg", { type: "image/jpeg" });
}

export function AvatarEditor({ nickname, photoVersion }: { nickname: string; photoVersion?: string }) {
  const input = useRef<HTMLInputElement>(null);
  const [version, setVersion] = useState(photoVersion);
  const [message, setMessage] = useState("");
  const [pending, start] = useTransition();

  const onPick = (file: File | undefined) => {
    if (!file) return;
    setMessage("");
    start(async () => {
      try {
        const body = new FormData();
        body.set("file", await squareJpeg(file));
        const r = await setAvatar(body);
        if (r.error) setMessage(r.error); else setVersion(String(Date.now()));
      } catch (e) {
        setMessage(e instanceof Error ? e.message : "อัปโหลดไม่สำเร็จ");
      }
    });
  };
  const confirm = useConfirm();
  const onRemove = async () => {
    if (!(await confirm({ title: "ลบรูปโปรไฟล์?", confirmLabel: "ลบรูป", danger: true }))) return;
    setMessage("");
    start(async () => { const r = await removeAvatar(); if (r.error) setMessage(r.error); else setVersion(undefined); });
  };

  return (
    <div className="avatar-editor">
      <button type="button" className="profile-avatar avatar-big" onClick={() => input.current?.click()} disabled={pending} aria-label="เปลี่ยนรูปโปรไฟล์">
        {version ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={`/avatar?v=${version}`} alt="" /> : nickname}
        <span className="avatar-badge" aria-hidden="true"><Camera size={14} /></span>
        {pending && <span className="avatar-busy">กำลังบันทึก…</span>}
      </button>
      <input ref={input} type="file" accept="image/jpeg,image/png,image/webp,image/*" hidden onChange={(e) => { onPick(e.target.files?.[0]); e.target.value = ""; }} />
      {version && !pending && <button type="button" className="avatar-remove" onClick={onRemove} aria-label="ลบรูปโปรไฟล์"><Trash2 size={13} /></button>}
      {message && <p role="alert" className="avatar-msg">{message}</p>}
    </div>
  );
}
