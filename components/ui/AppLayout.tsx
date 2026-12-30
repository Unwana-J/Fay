"use client";

import { createContext, useContext, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { MotionConfig } from "framer-motion";
import Sidebar from "@/components/ui/Sidebar";
import MobileBottomNav, { isImmersiveRoute } from "@/components/ui/MobileBottomNav";
import AuthGate from "@/components/auth/AuthGate";
import FloatingFeedbackWidget from "@/components/feedback/FloatingFeedbackWidget";
import CelestialAscensionOverlay from "@/components/ui/CelestialAscensionOverlay";
import FriendStreakInviteBanner from "@/components/notifications/FriendStreakInviteBanner";
import SoundToggle from "@/components/ui/SoundToggle";
import { useAppStore } from "@/store/useAppStore";
import { setOnboardedCookie } from "@/lib/onboarding-cookie";
import { MessageSquareHeart, Orbit, ShieldAlert } from "lucide-react";

const InitialOnboardedContext = createContext(false);

export function useInitialOnboarded() {
  return useContext(InitialOnboardedContext);
}

export default function AppLayout({
  children,
  initialOnboarded = false,
}: {
  children: React.ReactNode;
  initialOnboarded?: boolean;
}) {
  const pathname = usePathname();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [mobileConstellationPulse, setMobileConstellationPulse] = useState<string | null>(null);
  const drawerRef = useRef<HTMLDivElement>(null);
  const drawerTouchStartRef = useRef<{ x: number; y: number; time: number } | null>(null);
  const [drawerDragX, setDrawerDragX] = useState<number | null>(null);
  const isOnboarded = useAppStore((s) => s.isOnboarded);
  const openFeedbackPrompt = useAppStore((s) => s.openFeedbackPrompt);
  const openSafetyModal = useAppStore((s) => s.openSafetyModal);

  useEffect(() => {
    setMounted(true);
  }, []);

  // Keep closed mobile drawer out of keyboard/VoiceOver focus order, and close on Escape
  useEffect(() => {
    const syncInert = () => {
      const el = drawerRef.current as (HTMLDivElement & { inert?: boolean }) | null;
      if (!el) return;
      const isMobile = window.matchMedia("(max-width: 767px)").matches;
      el.inert = isMobile && !sidebarOpen;
    };
    syncInert();
    const mq = window.matchMedia("(max-width: 767px)");
    mq.addEventListener("change", syncInert);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && sidebarOpen) {
        setSidebarOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      mq.removeEventListener("change", syncInert);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [sidebarOpen]);

  useEffect(() => {
    if (!mounted) return;
    setOnboardedCookie(isOnboarded);
  }, [mounted, isOnboarded]);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | null = null;
    function onPulse(e: Event) {
      const custom = e as CustomEvent<{ kind?: "sun" | "moon" | "star" }>;
      const kind = custom.detail?.kind || "star";
      const label = kind === "sun" ? "+1 Sun" : kind === "moon" ? "+1 Moon" : "+1 Star";
      setMobileConstellationPulse(label);
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => setMobileConstellationPulse(null), 6500);
    }
    window.addEventListener("fey:constellation-nav-pulse", onPulse);
    return () => {
      window.removeEventListener("fey:constellation-nav-pulse", onPulse);
      if (timer) clearTimeout(timer);
    };
  }, []);

  // Vatar / Lagos Life embedded games: complete isolation from AuthGate, sidebars, and widgets
  const isVatar = pathname?.startsWith("/vatar");
  if (isVatar) {
    return (
      <MotionConfig reducedMotion="user">
        <main className="min-h-dvh flex flex-col w-full max-w-full overflow-x-clip">{children}</main>
      </MotionConfig>
    );
  }

  // Standalone routes (public shared notes, public landing page, root landing for un-onboarded visitors & admin portal)
  const effectiveOnboarded = mounted ? isOnboarded : initialOnboarded;
  const isRootLanding = pathname === "/" && !effectiveOnboarded;
  const isPublicLanding = pathname === "/about" || isRootLanding;
  const isStandalone = pathname?.startsWith("/note/") || pathname?.startsWith("/admin") || isPublicLanding;

  if (isStandalone) {
    return (
      <InitialOnboardedContext.Provider value={initialOnboarded}>
        <MotionConfig reducedMotion="user">
          <AuthGate>
            <main className="min-h-dvh flex flex-col w-full max-w-full overflow-x-clip">
              {children}
            </main>
            {!isPublicLanding && !pathname?.startsWith("/admin") && <FloatingFeedbackWidget />}
            <CelestialAscensionOverlay />
          </AuthGate>
        </MotionConfig>
      </InitialOnboardedContext.Provider>
    );
  }

  return (
    <InitialOnboardedContext.Provider value={initialOnboarded}>
      <MotionConfig reducedMotion="user">
      <AuthGate>
        <div className="flex h-dvh md:h-auto md:min-h-dvh w-full max-w-full overflow-hidden md:overflow-x-clip">
          {/* Mobile overlay backdrop — sits above mobile header & bottom nav (z-30) */}
          <div
            aria-hidden={!sidebarOpen}
            className={`fixed inset-0 z-40 bg-black/40 backdrop-blur-[2px] md:hidden transition-opacity duration-200 ease-out ${
              sidebarOpen ? "opacity-100 pointer-events-auto" : "opacity-0 pointer-events-none"
            }`}
            onClick={() => setSidebarOpen(false)}
          />

          {/* Sidebar — hidden on mobile unless open (iOS-like drawer curve, 1:1 swipe left to close) */}
          <div
            ref={drawerRef}
            onTouchStart={(e) => {
              if (!sidebarOpen) return;
              const t = e.touches[0];
              if (t) drawerTouchStartRef.current = { x: t.clientX, y: t.clientY, time: performance.now() };
            }}
            onTouchMove={(e) => {
              const start = drawerTouchStartRef.current;
              const t = e.touches[0];
              if (!start || !t || !sidebarOpen) return;
              const dx = t.clientX - start.x;
              const dy = Math.abs(t.clientY - start.y);
              if (drawerDragX === null && dy > Math.abs(dx)) {
                // Vertical scroll inside drawer — abort horizontal swipe tracking
                drawerTouchStartRef.current = null;
                return;
              }
              const width = drawerRef.current?.offsetWidth || 240;
              // 1:1 finger tracking leftward; subtle rubber-band resistance past 0
              const clamped = dx > 0 ? dx * 0.15 : Math.max(-width, dx);
              setDrawerDragX(clamped);
            }}
            onTouchEnd={(e) => {
              const start = drawerTouchStartRef.current;
              drawerTouchStartRef.current = null;
              const t = e.changedTouches[0];
              setDrawerDragX(null);
              if (!start || !t || !sidebarOpen) return;
              const dx = t.clientX - start.x;
              const dy = Math.abs(t.clientY - start.y);
              const elapsed = Math.max(1, performance.now() - start.time);
              const velocity = Math.abs(dx) / elapsed;
              const width = drawerRef.current?.offsetWidth || 240;
              if ((dx < -width * 0.35 || (dx < -24 && velocity > 0.11)) && dy < 90) {
                setSidebarOpen(false);
              }
            }}
            onTouchCancel={() => {
              drawerTouchStartRef.current = null;
              setDrawerDragX(null);
            }}
            style={
              drawerDragX !== null
                ? { transform: `translate3d(${drawerDragX}px, 0, 0)`, transition: "none" }
                : undefined
            }
            className={`
              fixed inset-y-0 left-0 z-[45] transform transition-transform duration-300 ease-[cubic-bezier(0.32,0.72,0,1)]
              md:z-40 md:translate-x-0
              ${sidebarOpen ? "translate-x-0 shadow-2xl md:shadow-none" : "-translate-x-full md:translate-x-0"}
            `}
          >
            <Sidebar onClose={() => setSidebarOpen(false)} />
          </div>

        {/* Main content — locked app shell on mobile so scrolled text never bleeds into iOS status bar */}
        <main className="flex-1 h-dvh md:h-auto md:min-h-dvh flex flex-col md:ml-60 w-full max-w-full min-w-0 overflow-hidden md:overflow-x-clip">
          {/* Mobile top bar */}
          <header
            className="md:hidden shrink-0 z-30 pt-[env(safe-area-inset-top)] pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)] border-b bg-[var(--bg-base)]"
            style={{ borderColor: "var(--border-dim)" }}
          >
            <div className="flex items-center justify-between px-3 h-14">
            <div className="flex items-center">
              <button
                onClick={() => setSidebarOpen(true)}
                className="min-w-11 min-h-11 -ml-1 flex items-center justify-center rounded-xl hover:bg-[var(--bg-input)] active:scale-95 transition-transform"
                aria-label="Open navigation"
              >
                <svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
                  <line x1="2" y1="4.5" x2="16" y2="4.5" />
                  <line x1="2" y1="9" x2="16" y2="9" />
                  <line x1="2" y1="13.5" x2="16" y2="13.5" />
                </svg>
              </button>
              <span className="ml-1.5 font-serif font-bold text-base" style={{ color: "var(--text)" }}>Fey</span>
            </div>

            <div className="flex items-center gap-1.5">
              <Link
                href="/constellation"
                data-constellation-nav="mobile"
                className={`min-h-10 min-w-10 px-2.5 rounded-full text-xs font-mono font-semibold border transition-colors active:scale-95 flex items-center justify-center gap-1.5 ${
                  mobileConstellationPulse
                    ? "border-[var(--gold)] bg-[var(--gold-bg)] text-[var(--gold)] ring-2 ring-[var(--gold)]/30"
                    : "border-[var(--border-dim)] hover:bg-[var(--bg-input)] text-[var(--text-dim)]"
                }`}
                title="Constellation"
                aria-label="Constellation"
              >
                <Orbit size={15} className={mobileConstellationPulse ? "text-[var(--gold)] animate-spin" : "text-[var(--gold)]"} />
                {mobileConstellationPulse && (
                  <span className="text-[10px] font-bold text-[var(--gold)]">
                    {mobileConstellationPulse}
                  </span>
                )}
              </Link>
              <button
                onClick={() => openFeedbackPrompt("mobile_top")}
                className="min-h-10 px-2.5 rounded-full text-xs font-mono font-medium border border-[var(--border-dim)] hover:bg-[var(--bg-input)] active:scale-95 transition-colors text-[var(--gold)] flex items-center gap-1.5 cursor-pointer shrink-0"
                title="Send feedback"
                aria-label="Send feedback"
              >
                <MessageSquareHeart size={14} className="text-amber-600 shrink-0" />
                <span className="text-[11px]">Feedback</span>
              </button>
              <SoundToggle className="min-w-10 min-h-10 flex items-center justify-center" />
              <button
                onClick={() => openSafetyModal()}
                className="min-w-10 min-h-10 flex items-center justify-center rounded-full border border-[var(--border-dim)] hover:bg-[var(--bg-input)] active:scale-95 transition-colors text-[var(--terra)] cursor-pointer"
                title="Safety & Incident Desk"
                aria-label="Safety Desk"
              >
                <ShieldAlert size={15} />
              </button>
            </div>
            </div>
          </header>

          <div
            id="fey-mobile-scroll"
            className={`flex-1 min-h-0 w-full max-w-full min-w-0 overflow-x-hidden overflow-y-auto overscroll-contain pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)] md:overflow-visible md:pl-0 md:pr-0 md:pb-0 ${
              isImmersiveRoute(pathname)
                ? "pb-[env(safe-area-inset-bottom,0px)]"
                : "pb-[calc(4rem+env(safe-area-inset-bottom,0px))]"
            }`}
          >
            <FriendStreakInviteBanner />
            {children}
          </div>
        </main>
          <MobileBottomNav />
          <FloatingFeedbackWidget />
          <CelestialAscensionOverlay />
        </div>
      </AuthGate>
      </MotionConfig>
    </InitialOnboardedContext.Provider>
  );
}
