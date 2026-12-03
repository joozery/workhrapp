import Image from "next/image";
import { WooBrand } from "@/components/woo-brand";
import "./loading-screen.css";

export function LoadingScreen({ document = false }: { document?: boolean }) {
  return (
    <div className={document ? "app-loading app-loading--document no-print" : "app-loading"} role="status">
      <WooBrand logoSrc="/wooyou-header-logo.webp" />
      <div className="app-loading-art">
        <Image src="/work-hr-loading.webp" alt="" width={240} height={240} unoptimized />
      </div>
      <p>{document ? "กำลังโหลดสลิปเงินเดือน…" : "กำลังโหลด Work HR…"}</p>
      <span className="app-loading-track" aria-hidden="true" />
    </div>
  );
}
