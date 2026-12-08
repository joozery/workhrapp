"use client";

import { AlertDialog, Button, Flex } from "@radix-ui/themes";
import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from "react";

export type ConfirmOptions = { title: string; description?: string; confirmLabel?: string; cancelLabel?: string; danger?: boolean };
type Ask = (options: ConfirmOptions) => Promise<boolean>;

const ConfirmContext = createContext<Ask | null>(null);

/** `const confirm = useConfirm(); if (await confirm({ title: "ส่งคำขอ?" })) { … }` — a styled "are you sure?" that works in the native app (window.confirm looks out of place there). */
export const useConfirm = () => {
  const ctx = useContext(ConfirmContext);
  if (!ctx) throw new Error("useConfirm must be used inside <ConfirmProvider>");
  return ctx;
};

export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [options, setOptions] = useState<ConfirmOptions | null>(null);
  const resolver = useRef<((ok: boolean) => void) | null>(null);

  const ask = useCallback<Ask>((o) => new Promise((resolve) => { resolver.current?.(false); resolver.current = resolve; setOptions(o); }), []);
  const settle = (ok: boolean) => { resolver.current?.(ok); resolver.current = null; setOptions(null); };

  return (
    <ConfirmContext.Provider value={ask}>
      {children}
      <AlertDialog.Root open={options !== null} onOpenChange={(open) => { if (!open) settle(false); }}>
        <AlertDialog.Content maxWidth="400px">
          <AlertDialog.Title>{options?.title}</AlertDialog.Title>
          {options?.description && <AlertDialog.Description size="2">{options.description}</AlertDialog.Description>}
          <Flex gap="3" mt="4" justify="end">
            <AlertDialog.Cancel><Button variant="soft" color="gray">{options?.cancelLabel ?? "ยกเลิก"}</Button></AlertDialog.Cancel>
            <AlertDialog.Action><Button color={options?.danger ? "red" : undefined} onClick={() => settle(true)}>{options?.confirmLabel ?? "ยืนยัน"}</Button></AlertDialog.Action>
          </Flex>
        </AlertDialog.Content>
      </AlertDialog.Root>
    </ConfirmContext.Provider>
  );
}
