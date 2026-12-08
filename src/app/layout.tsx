import type { Metadata, Viewport } from "next";
import { Suspense } from "react";
import { Noto_Sans_Thai } from "next/font/google";
import { Theme } from "@radix-ui/themes";
import { ConfirmProvider } from "@/components/confirm-provider";
import { NativeStatusBar } from "@/components/native-status-bar";
import "./globals.css";

const notoThai = Noto_Sans_Thai({
  variable: "--font-noto-thai",
  subsets: ["thai", "latin"],
  weight: ["400", "500", "600", "700"],
});

export const metadata: Metadata = {
  title: "Work HR",
  description: "ระบบบริหารงานบุคคล",
  appleWebApp: { capable: true, title: "Work HR", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#111111",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="th" className={`${notoThai.variable} antialiased`}>
      <body>
        <Theme accentColor="yellow" grayColor="slate" radius="large" scaling="100%">
          <Suspense fallback={null}><NativeStatusBar /></Suspense>
          <ConfirmProvider>{children}</ConfirmProvider>
        </Theme>
      </body>
    </html>
  );
}
