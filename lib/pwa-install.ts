"use client";

import { useEffect, useState } from "react";
import { analytics } from "@/lib/analytics";
import { isIOS, isStandalone } from "@/lib/push-notifications";

export interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[];
  readonly userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
  prompt(): Promise<void>;
}

declare global {
  interface Window {
    __feyDeferredInstallPrompt?: BeforeInstallPromptEvent | null;
    __feyAppInstalled?: boolean;
  }
}

export type InstallPlatform = "chromium-prompt" | "ios-safari" | "macos-safari" | "other";

const DISMISS_KEY = "fey:pwa-install-dismissed";
const DISMISS_DAYS = 14;

let deferredPrompt: BeforeInstallPromptEvent | null = null;
let installedFlag = false;
let initialized = false;
const listeners = new Set<() => void>();

function notify() {
  listeners.forEach((fn) => fn());
}

/**
 * Registers global `beforeinstallprompt` and `appinstalled` listeners once per session,
 * and picks up any prompt event captured synchronously by the inline <head> script before hydration.
 */
export function initPwaInstallListener(): void {
  if (typeof window === "undefined") return;

  if (window.__feyDeferredInstallPrompt && !deferredPrompt) {
    deferredPrompt = window.__feyDeferredInstallPrompt;
  }
  if (window.__feyAppInstalled || isStandalone()) {
    installedFlag = true;
  }

  if (initialized) return;
  initialized = true;

  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    deferredPrompt = event as BeforeInstallPromptEvent;
    window.__feyDeferredInstallPrompt = deferredPrompt;
    notify();
  });

  window.addEventListener("fey:install-prompt-ready", () => {
    if (window.__feyDeferredInstallPrompt) {
      deferredPrompt = window.__feyDeferredInstallPrompt;
      notify();
    }
  });

  window.addEventListener("appinstalled", () => {
    deferredPrompt = null;
    window.__feyDeferredInstallPrompt = null;
    installedFlag = true;
    analytics.track("pwa_installed");
    notify();
  });

  window.addEventListener("fey:app-installed", () => {
    deferredPrompt = null;
    installedFlag = true;
    notify();
  });
}

function isMacOSSafari(): boolean {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent;
  const isMac = /Macintosh|Mac OS X/.test(ua) && !isIOS();
  const isSafari = /Safari/.test(ua) && !/Chrome|Chromium|Edg|OPR|Brave|Firefox|CriOS|FxiOS/.test(ua);
  return isMac && isSafari;
}

export function isInstallDismissed(): boolean {
  if (typeof window === "undefined") return false;
  try {
    const raw = localStorage.getItem(DISMISS_KEY);
    if (!raw) return false;
    const at = Number(raw);
    if (!Number.isFinite(at)) return false;
    return Date.now() - at < DISMISS_DAYS * 24 * 60 * 60 * 1000;
  } catch {
    return false;
  }
}

export function dismissInstallPrompt(): void {
  try {
    localStorage.setItem(DISMISS_KEY, String(Date.now()));
  } catch {
    /* ignore */
  }
  notify();
}

export async function triggerNativeInstall(): Promise<"accepted" | "dismissed" | "unavailable"> {
  if (!deferredPrompt) return "unavailable";
  const promptEvent = deferredPrompt;
  try {
    await promptEvent.prompt();
    const { outcome } = await promptEvent.userChoice;
    analytics.track("pwa_install_prompt_result", { outcome });
    if (outcome === "accepted") {
      deferredPrompt = null;
      window.__feyDeferredInstallPrompt = null;
      installedFlag = true;
    }
    notify();
    return outcome;
  } catch {
    return "unavailable";
  }
}

export function usePwaInstall() {
  const [, setTick] = useState(0);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    initPwaInstallListener();
    setMounted(true);
    const onChange = () => setTick((t) => t + 1);
    listeners.add(onChange);
    return () => {
      listeners.delete(onChange);
    };
  }, []);

  if (!mounted) {
    return {
      mounted: false,
      isInstalled: false,
      canNativeInstall: false,
      platform: "other" as InstallPlatform,
      dismissed: false,
      isMobile: false,
      install: triggerNativeInstall,
      dismiss: dismissInstallPrompt,
    };
  }

  const standalone = installedFlag || isStandalone();
  const canNativeInstall = Boolean(deferredPrompt) && !standalone;
  const ios = isIOS();
  const macSafari = isMacOSSafari();

  const platform: InstallPlatform = canNativeInstall
    ? "chromium-prompt"
    : ios
    ? "ios-safari"
    : macSafari
    ? "macos-safari"
    : "other";

  const isMobile =
    ios ||
    (typeof navigator !== "undefined" && /Android|Mobile|iPhone|iPad/i.test(navigator.userAgent));

  return {
    mounted: true,
    isInstalled: standalone,
    canNativeInstall,
    platform,
    dismissed: isInstallDismissed(),
    isMobile,
    install: triggerNativeInstall,
    dismiss: dismissInstallPrompt,
  };
}
