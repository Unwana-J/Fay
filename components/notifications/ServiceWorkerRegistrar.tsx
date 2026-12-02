"use client";

import { useEffect } from "react";
import { registerServiceWorker } from "@/lib/push-notifications";
import { initPwaInstallListener } from "@/lib/pwa-install";

function clearBadgeIfSupported() {
  if (typeof navigator === "undefined") return;
  const nav = navigator as Navigator & { clearAppBadge?: () => Promise<void> };
  if (typeof nav.clearAppBadge === "function") {
    nav.clearAppBadge().catch(() => {});
  }
}

/** Registers /sw.js, captures beforeinstallprompt, and clears PWA app badges on focus. */
export default function ServiceWorkerRegistrar() {
  useEffect(() => {
    initPwaInstallListener();
    clearBadgeIfSupported();

    const onVisible = () => {
      if (document.visibilityState === "visible") clearBadgeIfSupported();
    };
    document.addEventListener("visibilitychange", onVisible);

    if (process.env.NODE_ENV === "production") {
      registerServiceWorker();
    }

    return () => {
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);
  return null;
}
