import type { ReactNode } from "react";
import Link from "next/link";
import { BottomNav } from "@/components/bottom-nav";
import { WooBrand } from "@/components/woo-brand";
import { requireManager } from "@/lib/current-manager";
import "../(employee)/employee-app.css";
import "./manager.css";

const ROLE = { hr: "HR", executive: "ผู้บริหาร" } as const;

export default async function ManagerLayout({ children }: { children: ReactNode }) {
  const me = await requireManager();
  return (
    <div className="employee-app manager-app">
      <header className="employee-header">
        <Link href="/m" aria-label="ภาพรวม Tyre Space HR"><WooBrand inverse /></Link>
        <span className="m-role">{ROLE[me.role]} · {me.name}</span>
      </header>
      {children}
      <BottomNav app="manager" />
    </div>
  );
}
