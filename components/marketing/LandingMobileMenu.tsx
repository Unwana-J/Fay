"use client";

import { useState, useRef, useEffect } from "react";
import Link from "next/link";
import { Menu, X } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

export default function LandingMobileMenu() {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    function onPointerDown(e: PointerEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("pointerdown", onPointerDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("pointerdown", onPointerDown);
    };
  }, [open]);

  return (
    <div ref={containerRef} className="relative sm:hidden">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={open ? "Close menu" : "Open menu"}
        aria-expanded={open}
        className="p-2 rounded-xl border transition-[background-color,transform] duration-150 active:scale-95 hover:bg-[var(--bg-card)] cursor-pointer"
        style={{ borderColor: "var(--border)", color: "var(--text)" }}
      >
        {open ? <X size={16} /> : <Menu size={16} />}
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: -4 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: -4 }}
            transition={{ duration: 0.15, ease: [0.23, 1, 0.32, 1] }}
            className="origin-top-right absolute right-0 top-full mt-2 w-48 rounded-2xl border p-2 shadow-xl z-50"
            style={{
              background: "var(--bg-card)",
              borderColor: "var(--border)",
            }}
          >
            <div className="flex flex-col text-sm font-medium" style={{ color: "var(--text)" }}>
              <Link
                href="/discover"
                onClick={() => setOpen(false)}
                className="px-3 py-2.5 rounded-xl hover:bg-[var(--bg-panel)] transition-colors"
              >
                Daily Habit
              </Link>
              <Link
                href="/classroom"
                onClick={() => setOpen(false)}
                className="px-3 py-2.5 rounded-xl hover:bg-[var(--bg-panel)] transition-colors"
              >
                Classroom
              </Link>
              <Link
                href="/games"
                onClick={() => setOpen(false)}
                className="px-3 py-2.5 rounded-xl hover:bg-[var(--bg-panel)] transition-colors"
              >
                Games Parlor
              </Link>
              <a
                href="#why-fey"
                onClick={() => setOpen(false)}
                className="px-3 py-2.5 rounded-xl hover:bg-[var(--bg-panel)] transition-colors"
              >
                Why Fey
              </a>
              <a
                href="#faq"
                onClick={() => setOpen(false)}
                className="px-3 py-2.5 rounded-xl hover:bg-[var(--bg-panel)] transition-colors"
              >
                FAQ
              </a>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
