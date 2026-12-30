"use client";

import React, { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

interface HoldToConfirmButtonProps {
  onConfirm: () => void;
  label: string;
  holdingLabel?: string;
  durationMs?: number;
  className?: string;
  title?: string;
  ariaLabel?: string;
  icon?: React.ReactNode;
}

/**
 * Destructive action button that requires a deliberate press-and-hold rather
 * than a blocking native window.confirm() dialog.
 *
 * Uses compositor-friendly clip-path fill (linear while held, 200ms ease-out
 * snap-back on early release). Supports mouse, touch, and Space/Enter keyboard hold.
 */
export default function HoldToConfirmButton({
  onConfirm,
  label,
  holdingLabel = "Hold to confirm…",
  durationMs = 1400,
  className,
  title,
  ariaLabel,
  icon,
}: HoldToConfirmButtonProps) {
  const [holding, setHolding] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const confirmedRef = useRef(false);

  const cancelHold = () => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    setHolding(false);
  };

  const startHold = () => {
    if (holding) return;
    confirmedRef.current = false;
    setHolding(true);
    timerRef.current = setTimeout(() => {
      confirmedRef.current = true;
      timerRef.current = null;
      setHolding(false);
      onConfirm();
    }, durationMs);
  };

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  return (
    <button
      type="button"
      onPointerDown={(e) => {
        if (e.button !== 0 && e.pointerType === "mouse") return;
        e.stopPropagation();
        startHold();
      }}
      onPointerUp={cancelHold}
      onPointerLeave={cancelHold}
      onPointerCancel={cancelHold}
      onClick={(e) => {
        e.stopPropagation();
      }}
      onKeyDown={(e) => {
        if ((e.key === " " || e.key === "Enter") && !e.repeat) {
          e.preventDefault();
          startHold();
        }
      }}
      onKeyUp={(e) => {
        if (e.key === " " || e.key === "Enter") {
          cancelHold();
        }
      }}
      onBlur={cancelHold}
      title={title || `Press and hold to ${label.toLowerCase()}`}
      aria-label={ariaLabel || `${label} (press and hold to confirm)`}
      className={cn(
        "relative overflow-hidden select-none touch-manipulation transition-[transform,border-color,color,background-color] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] active:scale-[0.97] cursor-pointer",
        className
      )}
    >
      {/* Progress fill layer */}
      <span
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none"
        style={{
          background: "var(--red)",
          clipPath: holding ? "inset(0 0% 0 0)" : "inset(0 100% 0 0)",
          transition: holding
            ? `clip-path ${durationMs}ms linear`
            : "clip-path 200ms cubic-bezier(0.23, 1, 0.32, 1)",
        }}
      />

      {/* Label layer */}
      <span
        className={cn(
          "relative z-10 inline-flex items-center justify-center gap-1.5 transition-colors duration-150",
          holding && "text-white"
        )}
      >
        {icon}
        <span>{holding ? holdingLabel : label}</span>
      </span>
    </button>
  );
}
