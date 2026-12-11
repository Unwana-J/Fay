"use client";

import { useState, useEffect, useMemo } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion, AnimatePresence, useMotionValue, useSpring, useTransform } from "framer-motion";
import {
  LayoutDashboard, Compass, Orbit,
  Activity, User, Zap, X, Calendar, ChevronRight, Users, BookOpen, Dices,
  ShieldAlert, Sparkles, ShieldCheck, Flame
} from "lucide-react";
import { useAppStore, type CompletedSession } from "@/store/useAppStore";
import { getLevelForXP, getLevelProgress } from "@/lib/achievements";
import { cn } from "@/lib/utils";
import FeyLogo from "@/components/ui/FeyLogo";
import UserAvatar from "@/components/ui/UserAvatar";
import StreakCalendarModal from "@/components/ui/StreakCalendarModal";
import SoundToggle from "@/components/ui/SoundToggle";

const NAV_ITEMS = [
  { href: "/",              label: "Dashboard",     icon: LayoutDashboard },
  { href: "/discover",      label: "Discover",      icon: Compass },
  { href: "/classroom",     label: "Classroom",     icon: BookOpen },
  { href: "/games",         label: "Games",         icon: Dices },
  { href: "/constellation", label: "Constellation", icon: Orbit },
  { href: "/analytics",     label: "Analytics",     icon: Activity },
  { href: "/profile",       label: "Profile",       icon: User },
];

const WEEKDAY_HEADERS = ["S", "M", "T", "W", "T", "F", "S"];

// ─── Gamified Count-Up score count animation ─────────────────────────────────
function CountUp({ end, duration = 600 }: { end: number; duration?: number }) {
  const [count, setCount] = useState(0);

  useEffect(() => {
    if (typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setCount(end);
      return;
    }
    let rafId = 0;
    let startTimestamp: number | null = null;
    const step = (timestamp: number) => {
      if (!startTimestamp) startTimestamp = timestamp;
      const progress = Math.min((timestamp - startTimestamp) / duration, 1);
      const easeProgress = progress * (2 - progress);
      setCount(Math.floor(easeProgress * end));
      if (progress < 1) {
        rafId = window.requestAnimationFrame(step);
      }
    };
    rafId = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(rafId);
  }, [end, duration]);

  return <>{count}</>;
}

// ─── Main Sidebar ────────────────────────────────────────────────────────────
export default function Sidebar({ onClose }: { onClose?: () => void }) {
  const pathname = usePathname();
  const {
    profile,
    streak,
    sessions,
    triviaHistory = [],
    mathleticsHistory = [],
    articulateHistory = [],
    buyStreakShield,
    syncActivityDates,
    openFeedbackPrompt,
    openSafetyModal,
  } = useAppStore();
  const [showStreakModal, setShowStreakModal] = useState(false);
  
  const level   = getLevelForXP(profile.xp);
  const progress = getLevelProgress(profile.xp);

  // Sync historical scores from server if available for this scholar
  useEffect(() => {
    if (!profile?.username || profile.username.trim() === "Scholar") return;
    fetch(`/api/trivia/scores?username=${encodeURIComponent(profile.username.trim())}`)
      .then((res) => res.json())
      .then((data) => {
        if (Array.isArray(data?.dates) && data.dates.length > 0) {
          syncActivityDates(data.dates);
        }
      })
      .catch(() => {});
  }, [profile?.username, syncActivityDates]);

  // Separate research dates vs game dates for visual calendar distinction
  const { activityDates, researchDates, gameDates } = useMemo(() => {
    const all = new Set<string>();
    const res = new Set<string>();
    const gm = new Set<string>();

    const toIso = (ts: number) => {
      const d = new Date(ts);
      const yr = d.getFullYear();
      const mo = String(d.getMonth() + 1).padStart(2, "0");
      const dy = String(d.getDate()).padStart(2, "0");
      return `${yr}-${mo}-${dy}`;
    };

    (sessions || []).forEach((s) => {
      if (s.date) {
        const dt = s.date.slice(0, 10);
        all.add(dt);
        res.add(dt);
      }
    });

    (triviaHistory || []).forEach((t) => {
      const dt = t.date ? t.date.slice(0, 10) : t.timestamp ? toIso(t.timestamp) : null;
      if (dt) {
        all.add(dt);
        gm.add(dt);
      }
    });

    (mathleticsHistory || []).forEach((m) => {
      const dt = m.date ? m.date.slice(0, 10) : m.timestamp ? toIso(m.timestamp) : null;
      if (dt) {
        all.add(dt);
        gm.add(dt);
      }
    });

    (articulateHistory || []).forEach((a) => {
      const dt = a.date ? a.date.slice(0, 10) : a.timestamp ? toIso(a.timestamp) : null;
      if (dt) {
        all.add(dt);
        gm.add(dt);
      }
    });

    (streak.history || []).forEach((h) => {
      if (h.date) {
        const dt = h.date.slice(0, 10);
        all.add(dt);
        if (!res.has(dt)) gm.add(dt);
      }
    });

    return { activityDates: all, researchDates: res, gameDates: gm };
  }, [sessions, triviaHistory, mathleticsHistory, articulateHistory, streak.history]);

  const isActive = (href: string) =>
    href === "/" ? pathname === "/" : pathname.startsWith(href);

  const [constellationPulse, setConstellationPulse] = useState<string | null>(null);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | null = null;
    function onPulse(e: Event) {
      const custom = e as CustomEvent<{ kind?: "sun" | "moon" | "star" }>;
      const kind = custom.detail?.kind || "star";
      const label = kind === "sun" ? "+1 Sun" : kind === "moon" ? "+1 Moon" : "+1 Star";
      setConstellationPulse(label);
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => setConstellationPulse(null), 6500);
    }
    window.addEventListener("fey:constellation-nav-pulse", onPulse);
    return () => {
      window.removeEventListener("fey:constellation-nav-pulse", onPulse);
      if (timer) clearTimeout(timer);
    };
  }, []);

  return (
    <>
      <aside className="h-dvh w-60 surface-panel flex flex-col pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)]">

        {/* ── Wordmark ── */}
        <div className="px-5 pt-6 pb-4 flex items-center justify-between" style={{ borderBottom: "1px solid var(--border-dim)" }}>
          <Link href="/" onClick={onClose} className="group flex items-center gap-2.5">
            {/* Custom Brain + Fairy Wings SVG Logo */}
            <FeyLogo size={28} />
            <div>
              <span
                className="font-space font-bold text-base tracking-tight"
                style={{ color: "var(--text)" }}
              >
                Fey
              </span>
              <div className="text-[9px] tracking-[0.14em] uppercase" style={{ color: "var(--text-mute)" }}>
                Think Deeper
              </div>
            </div>
          </Link>
          {/* Mobile close button */}
          {onClose && (
            <button
              onClick={onClose}
              className="md:hidden min-w-11 min-h-11 -mr-2 flex items-center justify-center rounded-xl hover:bg-[var(--bg-input)] active:scale-95 transition-[background-color,transform]"
              aria-label="Close navigation"
            >
              <X size={18} style={{ color: "var(--text-dim)" }} />
            </button>
          )}
        </div>

        {/* ── Navigation ── */}
        <nav className="flex-1 px-3 py-4 space-y-0.5 overflow-y-auto overscroll-contain">
          {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
            const active = isActive(href);
            const isConstellation = href === "/constellation";
            return (
              <Link key={href} href={href} onClick={onClose}>
                <motion.div
                  data-constellation-nav={isConstellation ? "desktop" : undefined}
                  whileTap={{ scale: 0.98 }}
                  animate={
                    isConstellation && constellationPulse
                      ? { scale: [1, 1.06, 1], transition: { duration: 0.45 } }
                      : undefined
                  }
                  className={cn(
                    "nav-item",
                    active && "active",
                    isConstellation && constellationPulse && "ring-2 ring-[var(--gold)] bg-[var(--gold-bg)]"
                  )}
                >
                  <Icon
                    size={15}
                    strokeWidth={active ? 2.2 : 1.8}
                    className={cn(isConstellation && constellationPulse && "text-[var(--gold)] animate-spin")}
                  />
                  <span>{label}</span>
                  {isConstellation && constellationPulse ? (
                    <motion.span
                      initial={{ scale: 0.6, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      className="ml-auto px-1.5 py-0.5 rounded-full text-[9px] font-mono font-bold"
                      style={{
                        background: "var(--gold)",
                        color: "#FDFCFA",
                      }}
                    >
                      {constellationPulse}
                    </motion.span>
                  ) : (
                    active && (
                      <motion.span
                        layoutId="nav-dot"
                        className="ml-auto w-1.5 h-1.5 rounded-full"
                        style={{ background: "var(--terra)" }}
                      />
                    )
                  )}
                </motion.div>
              </Link>
            );
          })}
        </nav>

        {/* ── User Profile & Streak ── */}
        <div className="px-4 py-3.5 space-y-3" style={{ borderTop: "1px solid var(--border-dim)" }}>
          <div className="flex items-center gap-3">
            <UserAvatar avatar={profile.avatar} size="sm" />
            <div className="flex-1 min-w-0">
              <div className="text-xs font-bold truncate" style={{ color: "var(--text)" }}>{profile.username}</div>
              <div className="text-[10px] truncate" style={{ color: "var(--text-mute)" }}>{level.title} · Lv {level.level}</div>
            </div>
            <SoundToggle />
          </div>

          {/* Elegant Streak Trigger */}
          <button
            type="button"
            onClick={() => setShowStreakModal(true)}
            className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs transition-[background-color,transform] duration-150 hover:bg-[var(--bg-input)]/70 active:scale-[0.98] border border-[var(--border-dim)] cursor-pointer text-left"
            style={{
              background: streak.current > 0 ? "rgba(122, 28, 46, 0.08)" : "var(--bg-input)/30",
            }}
          >
            <div className="flex items-center gap-1.5">
              {streak.current > 0 ? (
                <Flame size={15} className="text-amber-500 fill-amber-500/80 shrink-0" />
              ) : (
                <Flame size={15} className="text-[var(--text-mute)] opacity-50 shrink-0" />
              )}
              <span
                className="font-medium font-mono text-[11px]"
                style={{ color: streak.current > 0 ? "var(--terra)" : "var(--text)" }}
              >
                {streak.current} {streak.current === 1 ? "day streak" : "days streak"}
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              {(streak.shields ?? 0) > 0 && (
                <span
                  className="inline-flex items-center text-amber-600 dark:text-amber-400"
                  title={`${streak.shields} streak shield active`}
                >
                  <ShieldCheck size={13} />
                </span>
              )}
              <span className="text-[10px] font-mono" style={{ color: "var(--text-mute)" }}>
                History →
              </span>
            </div>
          </button>
        </div>

        {/* ── XP / Level ── */}
        <div className="px-4 pb-4 pt-1">
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-[10px] font-bold uppercase tracking-wider font-mono" style={{ color: "var(--text-mute)" }}>
              Level {level.level}
            </span>
            <span className="font-mono text-xs font-semibold" style={{ color: "var(--gold)" }}>
              {profile.xp} XP
            </span>
          </div>

          {/* XP bar (compositor-only scaleX) */}
          <div
            className="h-1.5 rounded-full overflow-hidden"
            style={{ background: "var(--bg-input)" }}
          >
            <motion.div
              className="h-full w-full rounded-full origin-left"
              style={{ background: "var(--gold)" }}
              initial={{ scaleX: 0 }}
              animate={{ scaleX: Math.max(0, Math.min(1, progress / 100)) }}
              transition={{ duration: 0.28, ease: [0.23, 1, 0.32, 1] }}
            />
          </div>
        </div>
      </aside>

      {/* Streak calendar popup */}
      <AnimatePresence>
        {showStreakModal && (
          <StreakCalendarModal
            onClose={() => setShowStreakModal(false)}
            streakCurrent={streak.current}
            streakLongest={streak.longest}
            streakLastDate={streak.lastDate}
            streakShields={streak.shields ?? 1}
            profileXp={profile.xp}
            onBuyShield={buyStreakShield}
            activityDates={activityDates}
            researchDates={researchDates}
            gameDates={gameDates}
          />
        )}
      </AnimatePresence>
    </>
  );
}
