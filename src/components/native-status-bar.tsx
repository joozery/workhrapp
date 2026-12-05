"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { Capacitor } from "@capacitor/core";
import { StatusBar, Style } from "@capacitor/status-bar";

// Employee screens have the black header; login, owner and admin are light.
const DARK_HEADER_ROUTES = ["/home", "/attendance", "/requests", "/documents", "/notifications", "/profile"];

/** In the iOS/Android app, keep status bar text readable for each screen. No-op on the web. */
export function NativeStatusBar() {
  const pathname = usePathname();

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    const dark = DARK_HEADER_ROUTES.some((route) => pathname === route || pathname.startsWith(`${route}/`));
    // Style.Dark = light text, for dark backgrounds.
    StatusBar.setStyle({ style: dark ? Style.Dark : Style.Light }).catch(() => {});
    if (Capacitor.getPlatform() === "android") {
      StatusBar.setBackgroundColor({ color: dark ? "#111111" : "#f6f6f4" }).catch(() => {});
    }
  }, [pathname]);

  return null;
}
