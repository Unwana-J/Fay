"use client";

import React, { useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { motion } from "framer-motion";
import { X, ShieldCheck, ChevronLeft, ChevronRight } from "lucide-react";
import { SPRING_MODAL } from "@/lib/motion";
import FriendStreaksTab from "@/components/ui/FriendStreaksTab";

const WEEKDAY_HEADERS = ["S", "M", "T", "W", "T", "F", "S"];

// ─── Streak Calculation Helper ───────────────────────────────────────────────
export function getStreakDates(current: number, lastDate: string | null): string[] {
  if (current <= 0 || !lastDate) return [];
  const dates: string[] = [];
  const currentDate = new Date(lastDate + "T00:00:00");
  for (let i = 0; i < current; i++) {
    const d = new Date(currentDate);
    d.setDate(currentDate.getDate() - i);
    const yr = d.getFullYear();
    const mo = String(d.getMonth() + 1).padStart(2, "0");
    const dy = String(d.getDate()).padStart(2, "0");
    dates.push(`${yr}-${mo}-${dy}`);
  }
  return dates;
}

// ─── Calendar Generator ──────────────────────────────────────────────────────
export function getMonthDays(year: number, month: number) {
  const firstDay = new Date(year, month, 1);
  const startDayOfWeek = firstDay.getDay(); // 0 = Sun, 6 = Sat
  const numDays = new Date(year, month + 1, 0).getDate();
  
  const days: Array<{ dateStr: string; dayNum: number; isPadding: boolean }> = [];
  
  // Padding for empty start cells
  for (let i = 0; i < startDayOfWeek; i++) {
    days.push({ dateStr: "", dayNum: 0, isPadding: true });
  }
  
  // Month days
  for (let d = 1; d <= numDays; d++) {
    const yr = year;
    const mo = String(month + 1).padStart(2, "0");
    const dy = String(d).padStart(2, "0");
    days.push({ dateStr: `${yr}-${mo}-${dy}`, dayNum: d, isPadding: false });
  }
  
  return days;
}

// ─── Streak Calendar Modal ────────────────────────────────────────────────────
export default function StreakCalendarModal({
  onClose,
  streakCurrent,
  streakLongest,
  streakLastDate,
  streakShields,
  profileXp,
  onBuyShield,
  activityDates,
  researchDates,
  gameDates,
  initialTab = "calendar",
}: {
  onClose: () => void;
  streakCurrent: number;
  streakLongest: number;
  streakLastDate: string | null;
  streakShields: number;
  profileXp: number;
  onBuyShield: () => boolean;
  activityDates: Set<string>;
  researchDates?: Set<string>;
  gameDates?: Set<string>;
  initialTab?: "calendar" | "friends";
}) {
  const streakDates = getStreakDates(streakCurrent, streakLastDate);
  const hasActivity = (dateStr: string) => activityDates.has(dateStr);
  const hasResearch = (dateStr: string) => Boolean(researchDates?.has(dateStr));
  const hasGame = (dateStr: string) => Boolean(gameDates?.has(dateStr));
  const isStreak = (dateStr: string) => streakDates.includes(dateStr);
  const [shieldMsg, setShieldMsg] = useState<string | null>(null);
  const mounted = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false
  );
  const [monthOffset, setMonthOffset] = useState(0);
  const [activeTab, setActiveTab] = useState<"calendar" | "friends">(initialTab);
  const [incomingInvitesCount, setIncomingInvitesCount] = useState(0);

  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth();

  // Anchor right-hand month to currentMonth + monthOffset (0 = current month)
  const leftMonthDate = new Date(currentYear, currentMonth + monthOffset - 1, 1);
  const rightMonthDate = new Date(currentYear, currentMonth + monthOffset, 1);

  const monthsToRender = [
    {
      key: `${leftMonthDate.getFullYear()}-${leftMonthDate.getMonth()}`,
      label: leftMonthDate.toLocaleDateString("en-US", { month: "long", year: "numeric" }),
      days: getMonthDays(leftMonthDate.getFullYear(), leftMonthDate.getMonth()),
    },
    {
      key: `${rightMonthDate.getFullYear()}-${rightMonthDate.getMonth()}`,
      label: rightMonthDate.toLocaleDateString("en-US", { month: "long", year: "numeric" }),
      days: getMonthDays(rightMonthDate.getFullYear(), rightMonthDate.getMonth()),
    },
  ];

  function handleAcquireShield() {
    const ok = onBuyShield();
    if (ok) {
      setShieldMsg("Scholar's Seal secured! Your streak is protected.");
    } else {
      setShieldMsg("Insufficient XP. Complete sprints to earn 150 XP.");
    }
    setTimeout(() => setShieldMsg(null), 3000);
  }

  if (!mounted || typeof document === "undefined") {
    return null;
  }

  return createPortal(
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 flex items-end sm:items-center justify-center z-50 p-0 sm:p-6 surface-modal backdrop-blur-sm overflow-y-auto overscroll-contain"
      onClick={onClose}
    >
      <motion.div
        initial={{ scale: 0.96, opacity: 0, y: 16 }}
        animate={{ scale: 1, opacity: 1, y: 0 }}
        exit={{ scale: 0.96, opacity: 0, y: 16 }}
        transition={SPRING_MODAL}
        onClick={(e) => e.stopPropagation()}
        className="rounded-t-3xl sm:rounded-3xl p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:p-8 max-w-2xl w-full surface-raised shadow-2xl border border-b-0 sm:border-b border-[var(--border-dim)] sm:my-auto max-h-[92dvh] sm:max-h-[90dvh] overflow-y-auto overscroll-contain"
      >
        <div className="w-10 h-1 rounded-full bg-[var(--border)] mx-auto mb-3 sm:hidden" aria-hidden="true" />
        {/* Header */}
        <div className="flex items-start justify-between mb-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="w-2 h-2 rounded-full bg-[var(--terra)]" />
              <span className="text-[11px] font-mono uppercase tracking-widest text-[var(--olive)] font-semibold">Scholar Cadence</span>
            </div>
            <h2 className="font-serif text-xl sm:text-2xl font-bold text-display tracking-tight text-[var(--text)]">Streak Calendar</h2>
            <p style={{ color: "var(--text-dim)" }} className="text-xs mt-1">
              Active streak: <span className="font-bold text-[var(--terra)]">{streakCurrent} {streakCurrent === 1 ? "day" : "days"}</span> · Longest streak: <span className="font-semibold text-[var(--text)]">{streakLongest} {streakLongest === 1 ? "day" : "days"}</span>
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-[var(--bg-input)] transition-colors cursor-pointer text-[var(--text-dim)] hover:text-[var(--text)]"
            aria-label="Close"
          >
            <X size={18} />
          </button>
        </div>

        <div className="print-divider mb-4" />

        {/* View switcher: Calendar | Friend Streaks */}
        <div className="inline-flex items-center p-1 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-input)] mb-5">
          <button
            type="button"
            onClick={() => setActiveTab("calendar")}
            className="px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer"
            style={{
              background: activeTab === "calendar" ? "var(--bg-card)" : "transparent",
              color: activeTab === "calendar" ? "var(--text)" : "var(--text-dim)",
              boxShadow: activeTab === "calendar" ? "0 1px 2px rgba(0,0,0,0.06)" : "none",
            }}
          >
            Calendar
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("friends")}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer"
            style={{
              background: activeTab === "friends" ? "var(--bg-card)" : "transparent",
              color: activeTab === "friends" ? "var(--text)" : "var(--text-dim)",
              boxShadow: activeTab === "friends" ? "0 1px 2px rgba(0,0,0,0.06)" : "none",
            }}
          >
            <span>Friend Streaks</span>
            {incomingInvitesCount > 0 && (
              <span className="inline-flex items-center justify-center min-w-[16px] h-4 px-1 rounded-full text-[10px] font-mono font-bold text-white bg-[var(--terra)]">
                {incomingInvitesCount}
              </span>
            )}
          </button>
        </div>

        {activeTab === "friends" ? (
          <FriendStreaksTab onIncomingCountChange={setIncomingInvitesCount} onNavigate={onClose} />
        ) : (
        <>
        {/* Month navigation */}
        <div className="flex items-center justify-between mb-3">
          <button
            type="button"
            onClick={() => setMonthOffset((m) => m - 1)}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-mono text-[var(--text-dim)] hover:text-[var(--text)] hover:bg-[var(--bg-input)] transition-colors cursor-pointer"
            aria-label="Previous month"
          >
            <ChevronLeft size={15} />
            <span>Earlier</span>
          </button>

          {monthOffset < 0 && (
            <button
              type="button"
              onClick={() => setMonthOffset(0)}
              className="px-2.5 py-1 rounded-lg text-[11px] font-mono font-semibold text-[var(--terra)] hover:bg-[var(--bg-input)] transition-colors cursor-pointer"
            >
              Back to current
            </button>
          )}

          <button
            type="button"
            onClick={() => setMonthOffset((m) => Math.min(0, m + 1))}
            disabled={monthOffset === 0}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-mono text-[var(--text-dim)] hover:text-[var(--text)] hover:bg-[var(--bg-input)] transition-colors cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed disabled:hover:bg-transparent"
            aria-label="Next month"
          >
            <span>Later</span>
            <ChevronRight size={15} />
          </button>
        </div>

        {/* Calendar grids */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 sm:gap-8 mb-6">
          {monthsToRender.map((m) => (
            <div key={m.key} className="space-y-3">
              <h3 className="text-center font-serif font-bold text-sm tracking-wide text-[var(--text)]">{m.label}</h3>
              <div className="grid grid-cols-7 text-center text-[10px] font-bold text-[var(--text-mute)] tracking-wider mb-1">
                {WEEKDAY_HEADERS.map((h, i) => <div key={i}>{h}</div>)}
              </div>
              <div className="grid grid-cols-7 gap-y-1.5 justify-items-center">
                {m.days.map((day, dIdx) => {
                  if (day.isPadding) return <div key={dIdx} className="w-8 h-8" />;
                  
                  const played = hasActivity(day.dateStr);
                  const isRes = hasResearch(day.dateStr);
                  const isGm = hasGame(day.dateStr) || (played && !isRes);
                  const active = isStreak(day.dateStr);

                  let cellClass = "w-8 h-8 flex items-center justify-center text-xs font-mono transition-all relative rounded-full ";
                  const cellStyle: React.CSSProperties = {};

                  if (isRes && isGm) {
                    cellClass += "text-white font-bold shadow-sm ";
                    cellStyle.background = "linear-gradient(135deg, var(--terra) 50%, var(--olive) 50%)";
                  } else if (isRes) {
                    cellClass += "text-white font-bold bg-[var(--terra)] shadow-sm ";
                  } else if (isGm) {
                    cellClass += "text-white font-bold bg-[var(--olive)] shadow-sm ";
                  } else if (active) {
                    cellClass += "bg-[var(--bg-input)] border border-[var(--terra)] text-[var(--terra)] font-bold ";
                  } else {
                    cellClass += "text-[var(--text)] hover:bg-[var(--bg-input)]/50";
                  }

                  if (active && (isRes || isGm)) {
                    cellStyle.boxShadow = "0 0 0 2px var(--bg-card), 0 0 0 3.5px var(--gold)";
                  }

                  const activityTypeLabel = isRes && isGm
                    ? "Research & Games"
                    : isRes
                    ? "Research Challenge"
                    : isGm
                    ? "Parlor Games"
                    : active
                    ? "Streak Protected"
                    : "";

                  return (
                    <div
                      key={dIdx}
                      title={activityTypeLabel ? `${day.dateStr} · ${activityTypeLabel}` : day.dateStr}
                      className={cellClass}
                      style={cellStyle}
                    >
                      {day.dayNum}
                      {active && (
                        <span className="absolute bottom-1 w-1 h-1 rounded-full bg-white/80" />
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        {/* Scholar's Seal (Loss Aversion / Streak Protection) */}
        <div
          className="p-4 rounded-xl border mb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4"
          style={{ background: "var(--bg-input)/30", borderColor: "var(--border-dim)" }}
        >
          <div className="flex items-start sm:items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-amber-500/10 border border-amber-500/25 flex items-center justify-center shrink-0 text-amber-600 dark:text-amber-400">
              <ShieldCheck size={20} />
            </div>
            <div>
              <div className="text-xs font-bold font-serif" style={{ color: "var(--text)" }}>
                Scholar&apos;s Seal of Protection
              </div>
              <p className="text-[11px]" style={{ color: "var(--text-dim)" }}>
                Automatically shields your streak if you miss a single day. You hold{" "}
                <span className="font-bold font-mono" style={{ color: "var(--terra)" }}>
                  {streakShields} active
                </span>
                .
              </p>
              {shieldMsg && (
                <p className="text-[10px] font-mono text-[var(--terra)] mt-1 font-semibold">
                  {shieldMsg}
                </p>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={handleAcquireShield}
            disabled={profileXp < 150}
            className="btn-ghost text-xs px-3 py-1.5 whitespace-nowrap font-mono cursor-pointer self-end sm:self-auto shrink-0"
            style={{
              opacity: profileXp >= 150 ? 1 : 0.5,
              borderColor: "var(--gold)",
              color: "var(--text)",
            }}
            title={profileXp < 150 ? "Earn 150 XP to acquire a seal" : "Acquire streak seal"}
          >
            Acquire (+1) · 150 XP
          </button>
        </div>

        {/* Legend */}
        <div className="flex flex-wrap items-center justify-center gap-5 pt-3 border-t" style={{ borderColor: "var(--border-dim)" }}>
          <div className="flex items-center gap-2 text-xs">
            <div className="w-5 h-5 rounded-full bg-[var(--terra)] text-white flex items-center justify-center text-[10px] font-bold">12</div>
            <span style={{ color: "var(--text-dim)" }}>Research Challenge</span>
          </div>
          <div className="flex items-center gap-2 text-xs">
            <div className="w-5 h-5 rounded-full bg-[var(--olive)] text-white flex items-center justify-center text-[10px] font-bold">12</div>
            <span style={{ color: "var(--text-dim)" }}>Games</span>
          </div>
          <div className="flex items-center gap-2 text-xs">
            <div
              className="w-5 h-5 rounded-full text-white flex items-center justify-center text-[10px] font-bold"
              style={{ background: "linear-gradient(135deg, var(--terra) 50%, var(--olive) 50%)" }}
            >
              12
            </div>
            <span style={{ color: "var(--text-dim)" }}>Both</span>
          </div>
        </div>
        </>
        )}
      </motion.div>
    </motion.div>,
    document.body
  );
}
