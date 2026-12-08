"use client";

import { useEffect } from "react";
import { savePushToken } from "@/app/(employee)/push-actions";

/** Native app only: asks for notification permission and registers this device's push token with the server. No-op on the web. */
export function PushRegistration() {
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { Capacitor } = await import("@capacitor/core");
      if (!Capacitor.isNativePlatform()) return;
      const { PushNotifications } = await import("@capacitor/push-notifications");
      const perm = await PushNotifications.checkPermissions();
      const granted = perm.receive === "granted" || (await PushNotifications.requestPermissions()).receive === "granted";
      if (!granted || cancelled) return;
      await PushNotifications.addListener("registration", (t) => { void savePushToken(t.value, Capacitor.getPlatform() === "ios" ? "ios" : "android"); });
      await PushNotifications.register();
    })().catch(() => undefined);
    return () => { cancelled = true; };
  }, []);
  return null;
}
