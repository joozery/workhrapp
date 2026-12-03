import { BottomNav } from "@/components/bottom-nav";

export default function OwnerLayout({ children }: LayoutProps<"/owner">) {
  return (
    <div className="app-frame">
      {children}
      <BottomNav app="owner" />
    </div>
  );
}
