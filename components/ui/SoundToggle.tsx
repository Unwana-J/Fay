"use client";

import { useEffect, useSyncExternalStore } from "react";
import { Volume2, VolumeX } from "lucide-react";
import { useAppStore } from "@/store/useAppStore";
import { isSoundEnabled, playSfx, setSoundEnabled, subscribeSoundEnabled, warmUpAudio } from "@/lib/sound";
import { cn } from "@/lib/utils";

interface SoundToggleProps {
  /** Compact icon-only button for top bars & game headers; "pill" shows icon + label */
  variant?: "icon" | "pill";
  className?: string;
}

const getServerSnapshot = () => true;

export default function SoundToggle({ variant = "icon", className }: SoundToggleProps) {
  const storeSoundEnabled = useAppStore((s) => s.settings.soundEnabled);
  const updateSettings = useAppStore((s) => s.updateSettings);
  const enabled = useSyncExternalStore(subscribeSoundEnabled, isSoundEnabled, getServerSnapshot);

  useEffect(() => {
    if (typeof storeSoundEnabled === "boolean" && storeSoundEnabled !== isSoundEnabled()) {
      setSoundEnabled(storeSoundEnabled);
    }
  }, [storeSoundEnabled]);

  const handleToggle = () => {
    const next = !enabled;
    setSoundEnabled(next);
    updateSettings({ soundEnabled: next });
    if (next) {
      warmUpAudio();
      playSfx("click", { force: true });
    }
  };

  if (variant === "pill") {
    return (
      <button
        type="button"
        onClick={handleToggle}
        aria-pressed={enabled}
        aria-label={enabled ? "Mute sound effects" : "Enable sound effects"}
        title={enabled ? "Sound effects on (click to mute)" : "Sound effects muted (click to enable)"}
        className={cn(
          "inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-mono font-medium border border-[var(--border-dim)] hover:bg-[var(--bg-input)] active:scale-95 transition-[background-color,transform,color] duration-150 cursor-pointer",
          enabled ? "text-[var(--text-dim)]" : "text-[var(--text-mute)] opacity-75",
          className
        )}
      >
        {enabled ? <Volume2 size={13} className="text-[var(--olive)]" /> : <VolumeX size={13} />}
        <span>{enabled ? "Sound" : "Muted"}</span>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={handleToggle}
      aria-pressed={enabled}
      aria-label={enabled ? "Mute sound effects" : "Enable sound effects"}
      title={enabled ? "Sound effects on (click to mute)" : "Sound effects muted (click to enable)"}
      className={cn(
        "p-1.5 rounded-full border border-[var(--border-dim)] hover:bg-[var(--bg-input)] active:scale-95 transition-[background-color,transform,color] duration-150 cursor-pointer",
        enabled ? "text-[var(--olive)]" : "text-[var(--text-mute)] opacity-75",
        className
      )}
    >
      {enabled ? <Volume2 size={14} /> : <VolumeX size={14} />}
    </button>
  );
}
