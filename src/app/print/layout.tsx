import { PrintToolbar } from "@/components/print-toolbar";
import "./print.css";

export default function PrintLayout({ children }: LayoutProps<"/print">) {
  return (
    <div className="print-view">
      <PrintToolbar />
      <main className="print-preview">
        <div className="print-sheet">{children}</div>
      </main>
    </div>
  );
}
