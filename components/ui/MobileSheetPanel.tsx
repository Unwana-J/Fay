"use client";

import React, { useEffect, useState } from "react";
import {
  motion,
  useDragControls,
  useReducedMotion,
  type PanInfo,
} from "framer-motion";
import { SPRING_MODAL } from "@/lib/motion";

interface MobileSheetPanelProps {
  onClose: () => void;
  className?: string;
  style?: React.CSSProperties;
  handleClassName?: string;
  onClick?: React.MouseEventHandler<HTMLDivElement>;
  children: React.ReactNode;
}

/**
 * Reusable modal/sheet container that behaves as a centered dialog on desktop (sm+)
 * and a native swipe-to-dismiss bottom sheet on mobile (< 640px).
 *
 * Dragging is initiated from the top grab handle (with a generous touch target)
 * so inner vertical scrolling never fights the dismiss gesture.
 */
export default function MobileSheetPanel({
  onClose,
  className = "",
  style,
  handleClassName = "",
  onClick,
  children,
}: MobileSheetPanelProps) {
  const dragControls = useDragControls();
  const prefersReducedMotion = useReducedMotion();
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(max-width: 639px)");
    const sync = () => setIsMobile(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  const handleDragEnd = (_: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
    // Dismiss on sufficient distance OR quick downward flick (~0.48px/ms)
    if (info.offset.y > 90 || info.velocity.y > 480) {
      onClose();
    }
  };

  return (
    <motion.div
      initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 16 }}
      animate={prefersReducedMotion ? { opacity: 1 } : { opacity: 1, scale: 1, y: 0 }}
      exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 16 }}
      transition={
        prefersReducedMotion
          ? { duration: 0.15 }
          : SPRING_MODAL
      }
      drag={isMobile && !prefersReducedMotion ? "y" : false}
      dragControls={dragControls}
      dragListener={false}
      dragConstraints={{ top: 0 }}
      dragElastic={{ top: 0.08, bottom: 0.55 }}
      dragSnapToOrigin
      dragTransition={{ bounceStiffness: 420, bounceDamping: 32 }}
      onDragEnd={handleDragEnd}
      onClick={onClick}
      className={className}
      style={style}
    >
      {/* Mobile swipe handle with generous touch hit area */}
      <div
        onPointerDown={(e) => {
          if (isMobile && !prefersReducedMotion) {
            dragControls.start(e);
          }
        }}
        className={`sm:hidden flex items-center justify-center pt-1 pb-3 -mt-2 cursor-grab active:cursor-grabbing touch-none shrink-0 ${handleClassName}`}
        aria-hidden="true"
      >
        <div className="w-10 h-1 rounded-full bg-[var(--border)]" />
      </div>

      {children}
    </motion.div>
  );
}
