"use client";

import { useState } from "react";
import { Check, Download, Share, SquarePlus, X } from "lucide-react";
import { analytics } from "@/lib/analytics";
import { usePwaInstall } from "@/lib/pwa-install";

export type InstallAppCardVariant = "card" | "banner" | "settings";

export default function InstallAppCard({
  variant = "card",
  source = "sprint",
}: {
  variant?: InstallAppCardVariant;
  source?: "sprint" | "dashboard" | "profile";
}) {
  const { mounted, isInstalled, canNativeInstall, platform, dismissed, isMobile, install, dismiss } =
    usePwaInstall();
  const [installing, setInstalling] = useState(false);
  const [showManualHint, setShowManualHint] = useState(false);

  if (!mounted) return null;

  // Settings card stays visible when installed to confirm status; other placements hide cleanly.
  if (isInstalled) {
    if (variant !== "settings") return null;
    return (
      <div
        className="rounded-2xl p-5 surface border text-left"
        style={{ borderColor: "var(--border)" }}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Download size={15} className="text-[var(--olive)]" />
            <h3 className="text-heading text-sm font-semibold" style={{ color: "var(--text)" }}>
              Fey App
            </h3>
          </div>
          <span
            className="inline-flex items-center gap-1 text-[10px] font-mono font-semibold uppercase px-2 py-0.5 rounded-full border"
            style={{
              borderColor: "var(--olive)",
              color: "var(--olive-text)",
              background: "var(--bg-input)",
            }}
          >
            <Check size={10} />
            Installed
          </span>
        </div>
        <p className="text-xs leading-relaxed mt-2" style={{ color: "var(--text-dim)" }}>
          You&apos;re running Fey as an installed app in its own window.
        </p>
      </div>
    );
  }

  // Respect user's "Not now" dismissal on sprint & dashboard placements (never hide in Profile settings).
  if (dismissed && variant !== "settings") return null;

  // On unsupported desktop browsers (e.g. Firefox) where neither native prompt nor Safari install exists,
  // don't clutter the sprint or dashboard; still show a helpful note in Profile settings.
  const canShowInstallFlow =
    canNativeInstall || platform === "ios-safari" || platform === "macos-safari";
  if (!canShowInstallFlow && variant !== "settings") return null;

  async function handleInstallClick() {
    if (canNativeInstall) {
      setInstalling(true);
      analytics.track("pwa_install_clicked", { source, platform });
      const outcome = await install();
      setInstalling(false);
      if (outcome === "unavailable") {
        setShowManualHint(true);
      }
      return;
    }
    analytics.track("pwa_install_guide_opened", { source, platform });
    setShowManualHint((prev) => !prev);
  }

  function handleDismiss() {
    analytics.track("pwa_install_dismissed", { source, platform });
    dismiss();
  }

  const description = isMobile
    ? "Open Fey in its own window, one tap from your home screen, straight to today's topic."
    : "Open Fey in its own window, one click from your dock or taskbar, straight to today's topic.";

  if (variant === "banner") {
    return (
      <div
        className="mt-4 p-4 sm:p-5 rounded-2xl border surface flex items-center justify-between gap-4 flex-wrap text-left"
        style={{ borderColor: "var(--border)" }}
      >
        <div className="flex items-start gap-3 min-w-0 flex-1">
          <div
            className="w-9 h-9 rounded-xl flex items-center justify-center border shrink-0 mt-0.5"
            style={{ borderColor: "var(--border-dim)", background: "var(--bg-input)" }}
          >
            <Download size={16} className="text-[var(--olive)]" />
          </div>
          <div className="min-w-0">
            <div className="font-serif font-bold text-sm" style={{ color: "var(--text)" }}>
              Install Fey as an app
            </div>
            <p className="text-xs leading-relaxed mt-0.5" style={{ color: "var(--text-dim)" }}>
              {description}
            </p>
            {showManualHint && (
              <div className="mt-2.5 text-xs" style={{ color: "var(--text)" }}>
                <ManualInstallSteps platform={platform} />
              </div>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleInstallClick}
            disabled={installing}
            className="px-4 py-2 rounded-xl text-xs font-bold text-white transition-opacity disabled:opacity-60 cursor-pointer"
            style={{ background: "var(--terra)" }}
          >
            {installing
              ? "Installing..."
              : canNativeInstall
              ? "Install"
              : showManualHint
              ? "Hide steps"
              : "How to install"}
          </button>
          <button
            type="button"
            onClick={handleDismiss}
            aria-label="Dismiss install prompt"
            className="p-2 rounded-lg transition-colors hover:bg-[var(--bg-input)] cursor-pointer"
            style={{ color: "var(--text-mute)" }}
          >
            <X size={14} />
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      className="w-full rounded-2xl p-5 border surface text-left"
      style={{
        borderColor: "var(--border)",
        background: "var(--bg-card)",
      }}
    >
      <div className="flex items-center gap-2 mb-1.5">
        <Download size={15} className="text-[var(--olive)] shrink-0" />
        <h3 className="font-serif font-bold text-sm sm:text-base" style={{ color: "var(--text)" }}>
          Install Fey as an app
        </h3>
      </div>

      <p className="text-xs sm:text-sm leading-relaxed mb-4" style={{ color: "var(--text-dim)" }}>
        {description}
      </p>

      {canNativeInstall ? (
        <div className="flex items-center gap-3 flex-wrap">
          <button
            type="button"
            onClick={handleInstallClick}
            disabled={installing}
            className="px-4 py-2 rounded-xl text-xs sm:text-sm font-bold text-white transition-opacity disabled:opacity-60 cursor-pointer"
            style={{ background: "var(--terra)" }}
          >
            {installing ? "Installing..." : "Install"}
          </button>
          {variant !== "settings" && (
            <button
              type="button"
              onClick={handleDismiss}
              disabled={installing}
              className="text-xs font-medium underline underline-offset-4 transition-opacity hover:opacity-80 cursor-pointer"
              style={{ color: "var(--text-dim)" }}
            >
              Not now
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          <div className="text-xs" style={{ color: "var(--text)" }}>
            <ManualInstallSteps platform={platform} />
          </div>
          {variant !== "settings" && (
            <button
              type="button"
              onClick={handleDismiss}
              className="text-xs font-medium underline underline-offset-4 transition-opacity hover:opacity-80 cursor-pointer"
              style={{ color: "var(--text-dim)" }}
            >
              Not now
            </button>
          )}
        </div>
      )}
    </div>
  );
}

function ManualInstallSteps({ platform }: { platform: string }) {
  if (platform === "ios-safari") {
    return (
      <ol className="space-y-1.5">
        <li className="flex items-center gap-1.5">
          <span className="font-mono text-[10px] text-[var(--text-mute)]">1</span>
          Tap <Share size={12} className="text-[var(--olive)] shrink-0" /> <strong>Share</strong> in
          Safari
        </li>
        <li className="flex items-center gap-1.5">
          <span className="font-mono text-[10px] text-[var(--text-mute)]">2</span>
          Choose <SquarePlus size={12} className="text-[var(--olive)] shrink-0" />{" "}
          <strong>Add to Home Screen</strong>
        </li>
      </ol>
    );
  }

  if (platform === "macos-safari") {
    return (
      <ol className="space-y-1.5">
        <li className="flex items-center gap-1.5">
          <span className="font-mono text-[10px] text-[var(--text-mute)]">1</span>
          Click <strong>File</strong> in Safari&apos;s top menu bar (or{" "}
          <Share size={12} className="text-[var(--olive)] inline shrink-0" /> <strong>Share</strong>)
        </li>
        <li className="flex items-center gap-1.5">
          <span className="font-mono text-[10px] text-[var(--text-mute)]">2</span>
          Choose <strong>Add to Dock</strong>
        </li>
      </ol>
    );
  }

  return (
    <p className="leading-relaxed" style={{ color: "var(--text-dim)" }}>
      Open your browser&apos;s address bar or menu in Chrome, Edge, or Safari and choose{" "}
      <strong style={{ color: "var(--text)" }}>Install Fey</strong> or{" "}
      <strong style={{ color: "var(--text)" }}>Add to Home Screen</strong>.
    </p>
  );
}
