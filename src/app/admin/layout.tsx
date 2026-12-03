import Link from "next/link";
import { Text } from "@radix-ui/themes";
import { AdminNav } from "@/components/admin-nav";
import { WooBrand } from "@/components/woo-brand";

export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return (
    <div className="min-h-dvh md:flex" style={{ background: "var(--gray-2)" }}>
      <aside className="no-print border-b md:sticky md:top-0 md:h-dvh md:w-60 md:shrink-0 md:border-b-0 md:border-r" style={{ borderColor: "var(--gray-5)", background: "white" }}>
        <div className="px-4 pt-4 md:pb-2">
          <WooBrand />
          <Text as="p" size="1" color="gray" mt="1">หลังบ้าน · แอดมิน</Text>
          <Text as="p" size="1" color="gray"><Link href="/home">← แอปพนักงาน</Link> · <Link href="/owner">แอปเจ้าของ</Link></Text>
        </div>
        <AdminNav />
      </aside>
      <main className="min-w-0 flex-1 p-4 md:p-6">{children}</main>
    </div>
  );
}
