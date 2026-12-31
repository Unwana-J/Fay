"use client";

import { motion } from "framer-motion";
import Link from "next/link";
import { useEffect, useMemo, useSyncExternalStore } from "react";
import { ChevronRight, Landmark, Sparkles, Target, CheckCircle2 } from "lucide-react";
import { useFeatureStore } from "@/store/useFeatureStore";
import { useAppStore } from "@/store/useAppStore";
import { shortCategoryName } from "@/lib/quant-plan";
import { todayStr } from "@/lib/utils";
import ActiveArenasShowcase from "@/components/games/ActiveArenasShowcase";
import GameSeoGuide from "@/components/seo/GameSeoGuide";
import JsonLd, { breadcrumbJsonLd, faqJsonLd, gamesJsonLd } from "@/components/seo/JsonLd";
import { GAME_SEO_CONTENT } from "@/lib/seo";
import {
  POLITICIAN_LAST_RESULT_KEY,
  POLITICIAN_STORAGE_EVENT,
  parseSavedPoliticianRecord,
} from "@/lib/politician-quiz";

function subscribePoliticianResult(callback: () => void) {
  if (typeof window === "undefined") return () => {};
  window.addEventListener("storage", callback);
  window.addEventListener(POLITICIAN_STORAGE_EVENT, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(POLITICIAN_STORAGE_EVENT, callback);
  };
}

function getPoliticianResultRaw(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage.getItem(POLITICIAN_LAST_RESULT_KEY);
  } catch {
    return null;
  }
}

export default function GamesHub() {
  const { features, fetchFeatures } = useFeatureStore();
  const quantPlan = useAppStore((s) => s.quantPlan);
  const savedPoliticianRaw = useSyncExternalStore(
    subscribePoliticianResult,
    getPoliticianResultRaw,
    () => null
  );
  const savedPolitician = useMemo(
    () => parseSavedPoliticianRecord(savedPoliticianRaw),
    [savedPoliticianRaw]
  );
  useEffect(() => {
    fetchFeatures();
  }, [fetchFeatures]);

  const activeQuantPlan = quantPlan?.activePlan ?? null;
  const today = todayStr();
  const quantDoneCount = activeQuantPlan ? activeQuantPlan.completedDates.length : 0;
  const quantDoneToday = Boolean(activeQuantPlan?.completedDates.includes(today));
  const quantFinished = Boolean(activeQuantPlan && quantDoneCount >= activeQuantPlan.durationDays);
  const quantNeedsRecheck = Boolean(quantFinished && !activeQuantPlan?.recheckAssessment);
  const quantDisplayDay = activeQuantPlan
    ? Math.min(quantDoneCount + (quantDoneToday ? 0 : 1), activeQuantPlan.durationDays)
    : 0;
  const quantPct = activeQuantPlan
    ? Math.min(100, Math.round((quantDoneCount / activeQuantPlan.durationDays) * 100))
    : 0;

  const allGames = [
    {
      id: "articulate",
      title: "Online Articulate",
      description: "The classic fast-paced word describing party game. Play with friends in real-time.",
      mainEmoji: "🎭",
      bgEmoji1: "⏳",
      bgEmoji2: "💬",
      href: "/play",
      color: "var(--terra)",
      accentBg: "rgba(122, 28, 46, 0.12)",
      accentBorder: "rgba(122, 28, 46, 0.28)",
      tags: ["Multiplayer", "Word Game", "Party"],
      isNew: false,
      enabled: (features?.enableOnlineArticulate ?? true) || (features?.enablePassThePhone ?? true),
    },
    {
      id: "trivia",
      title: "Naija Trivia",
      description: "Test your knowledge of Nigerian history, pop culture, and general knowledge in this fast quiz.",
      mainEmoji: "🇳🇬",
      bgEmoji1: "🧠",
      bgEmoji2: "🥁",
      href: "/games/trivia",
      color: "var(--olive)",
      accentBg: "rgba(68, 78, 44, 0.12)",
      accentBorder: "rgba(68, 78, 44, 0.28)",
      tags: ["Trivia", "Culture", "Knowledge"],
      isNew: true,
      enabled: features?.enableTrivia ?? true,
    },
    {
      id: "podium",
      title: "The Podium",
      description: "Spin a spicy hot-take topic, jot your angle, and let AI build your slide deck. Share with the crowd instantly.",
      mainEmoji: "🎤",
      bgEmoji1: "✨",
      bgEmoji2: "📊",
      href: "/podium",
      color: "var(--gold)",
      accentBg: "rgba(166, 124, 30, 0.12)",
      accentBorder: "rgba(166, 124, 30, 0.28)",
      tags: ["Party", "Presentation", "Hot Takes"],
      isNew: true,
      enabled: features?.enablePodium ?? true,
    },
    {
      id: "mathletics",
      title: "Quant",
      description: "Daily mental math training, adaptive level checks, 25s speed sprints, and friend leagues.",
      mainEmoji: "📐",
      bgEmoji1: "🧮",
      bgEmoji2: "🎲",
      href: "/games/mathletics",
      color: "rgb(45, 106, 79)",
      accentBg: "rgba(45, 106, 79, 0.12)",
      accentBorder: "rgba(45, 106, 79, 0.28)",
      tags: ["Daily Quant", "Level Check", "Speed Sprint"],
      isNew: !activeQuantPlan,
      liveBadge: activeQuantPlan
        ? quantNeedsRecheck
          ? "Re-Check Ready"
          : quantDoneToday
          ? `Day ${quantDoneCount}/${activeQuantPlan.durationDays} · Done`
          : `Day ${quantDisplayDay}/${activeQuantPlan.durationDays} · Ready`
        : undefined,
      enabled: features?.enableMathletics ?? true,
    },
    {
      id: "custom-trivia",
      title: "Custom Trivia",
      description: "Build your own trivia night from scratch or draft questions with AI. Share one link — friends play free.",
      mainEmoji: "🎯",
      bgEmoji1: "✨",
      bgEmoji2: "🏆",
      href: "/games/custom-trivia",
      color: "var(--terra)",
      accentBg: "rgba(122, 28, 46, 0.12)",
      accentBorder: "rgba(122, 28, 46, 0.28)",
      tags: ["Host Pass", "AI Assisted", "Group Night"],
      isNew: true,
      enabled: features?.enableCustomTrivia ?? false,
    }
  ];
  const games = allGames.filter((g) => g.enabled);

  return (
    <div className="min-h-dvh p-4 sm:p-8 max-w-5xl mx-auto">
      <div className="mb-8">
        <h1 className="font-serif text-3xl sm:text-4xl font-normal tracking-[-0.02em] mb-2" style={{ color: "var(--text)" }}>The Parlor</h1>
        <p style={{ color: "var(--text-dim)" }}>Take a break, challenge friends, or compete in daily tournament drops.</p>
      </div>

      {/* ── Limited-Time Viral Acquisition Special ── */}
      {(features?.enablePoliticianQuiz ?? true) && (
        <div
          className="mb-8 rounded-3xl p-5 sm:p-6 surface border shadow-xs flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4"
          style={{
            borderColor: "rgba(122, 28, 46, 0.28)",
            backgroundColor: "rgba(122, 28, 46, 0.04)",
          }}
        >
          {savedPolitician ? (
            <>
              <div className="min-w-0 flex-1 flex items-center gap-3.5 sm:gap-4">
                <div
                  className="w-12 h-12 rounded-full shrink-0 flex items-center justify-center font-serif font-bold text-base border-2"
                  style={{
                    backgroundColor: savedPolitician.result.primary.accentColor,
                    borderColor: "rgba(250, 248, 242, 0.7)",
                    color: "#FAF8F2",
                  }}
                >
                  {savedPolitician.result.primary.initials}
                </div>
                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <Landmark className="w-3.5 h-3.5 shrink-0" style={{ color: "var(--terra)" }} />
                    <span
                      className="text-[11px] font-semibold uppercase tracking-wider"
                      style={{ color: "var(--terra)" }}
                    >
                      Your Last Match · {savedPolitician.result.matchPct}%
                    </span>
                  </div>
                  <h2 className="font-serif text-lg sm:text-xl font-normal leading-snug" style={{ color: "var(--text)" }}>
                    {savedPolitician.result.primary.name}
                  </h2>
                  <p className="text-xs leading-relaxed" style={{ color: "var(--text-dim)" }}>
                    {savedPolitician.result.primary.archetype} · Running Mate: {savedPolitician.result.runningMate.shortName}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:flex sm:items-center gap-2.5 w-full sm:w-auto shrink-0">
                <Link
                  href="/games/politician?retake=1"
                  className="px-3.5 py-2.5 rounded-xl text-xs font-semibold border text-center transition-opacity hover:opacity-85"
                  style={{
                    borderColor: "var(--border-dim)",
                    color: "var(--text)",
                    backgroundColor: "var(--bg)",
                  }}
                >
                  Retake
                </Link>
                <Link
                  href="/games/politician"
                  className="px-4 py-2.5 rounded-xl text-xs font-semibold text-center transition-opacity hover:opacity-90"
                  style={{
                    backgroundColor: "var(--terra)",
                    color: "#ffffff",
                  }}
                >
                  View Details
                </Link>
              </div>
            </>
          ) : (
            <>
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <Landmark className="w-4 h-4 shrink-0" style={{ color: "var(--terra)" }} />
                  <span
                    className="text-[11px] font-semibold uppercase tracking-wider"
                    style={{ color: "var(--terra)" }}
                  >
                    Limited-Time Special · 12 Scenarios · 90s
                  </span>
                </div>
                <h2 className="font-serif text-lg sm:text-xl font-normal" style={{ color: "var(--text)" }}>
                  Which Nigerian Politician Are You?
                </h2>
                <p className="text-xs sm:text-sm" style={{ color: "var(--text-dim)" }}>
                  From ₦18,500 Bolt surges to VI group dinner bills — discover your Electoral Match, Running Mate, and Coalition score with friends.
                </p>
              </div>

              <Link
                href="/games/politician"
                className="w-full sm:w-auto text-center px-4 py-2.5 rounded-xl text-xs font-semibold shrink-0 transition-opacity hover:opacity-90"
                style={{
                  backgroundColor: "var(--terra)",
                  color: "#ffffff",
                }}
              >
                Take the Test
              </Link>
            </>
          )}
        </div>
      )}

      {/* ── Active Live Games (hidden when empty so the 4 game cards sit cleanly above the fold) ── */}
      <ActiveArenasShowcase showParlorLinks={false} hideWhenEmpty={true} className="mb-8" />

      {/* ── Active Daily Quant Challenge Banner ── */}
      {(features?.enableMathletics ?? true) && activeQuantPlan && (
        <div
          className="mb-8 rounded-3xl p-5 sm:p-6 surface border shadow-xs space-y-3"
          style={{
            borderColor:
              quantDoneToday && !quantNeedsRecheck
                ? "var(--border-dim)"
                : "rgba(68, 78, 44, 0.45)",
          }}
        >
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex items-center gap-2 flex-wrap">
                {quantDoneToday && !quantNeedsRecheck ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0" style={{ color: "var(--olive)" }} />
                ) : (
                  <Target className="w-4 h-4 shrink-0" style={{ color: "var(--olive)" }} />
                )}
                <span
                  className="text-[11px] font-semibold uppercase tracking-wider"
                  style={{ color: "var(--olive-text)" }}
                >
                  Daily Quant ·{" "}
                  {quantFinished
                    ? "Plan Complete"
                    : `Day ${quantDisplayDay} of ${activeQuantPlan.durationDays}`}
                </span>
              </div>
              <h2 className="font-serif text-lg font-bold" style={{ color: "var(--text)" }}>
                {quantNeedsRecheck
                  ? "Ready for your Level Re-Check"
                  : quantDoneToday
                  ? `Day ${quantDoneCount} of ${activeQuantPlan.durationDays} complete`
                  : `${activeQuantPlan.dailyQuestionCount} focused questions waiting (~${activeQuantPlan.dailyQuestionCount <= 5 ? 2 : activeQuantPlan.dailyQuestionCount <= 7 ? 3 : 5} min)`}
              </h2>
              <p className="text-xs truncate" style={{ color: "var(--text-dim)" }}>
                Focus: {activeQuantPlan.focusCategories.map(shortCategoryName).join(" · ")}
              </p>
            </div>

            <Link
              href={
                quantNeedsRecheck
                  ? "/games/mathletics?tab=plan&start=recheck"
                  : quantDoneToday
                  ? "/games/mathletics?tab=plan"
                  : "/games/mathletics?tab=plan&start=practice"
              }
              className="px-4 py-2.5 rounded-xl text-xs font-semibold shrink-0 transition-opacity hover:opacity-90"
              style={
                quantDoneToday && !quantNeedsRecheck
                  ? {
                      border: "1px solid var(--border)",
                      color: "var(--text)",
                      background: "var(--bg-input)",
                    }
                  : {
                      backgroundColor: "var(--terra)",
                      color: "#ffffff",
                    }
              }
            >
              {quantNeedsRecheck
                ? "Take Re-Check"
                : quantDoneToday
                ? "Open Daily Quant"
                : "Start Today's Practice"}
            </Link>
          </div>

          <div className="flex items-center gap-3">
            <div
              className="h-1.5 flex-1 rounded-full overflow-hidden"
              style={{ background: "var(--border-dim)" }}
            >
              <div
                className="h-full rounded-full transition-all duration-500"
                style={{ width: `${quantPct}%`, background: "var(--olive)" }}
              />
            </div>
            <span className="font-mono text-[11px] shrink-0" style={{ color: "var(--text-dim)" }}>
              {quantDoneCount}/{activeQuantPlan.durationDays} days
            </span>
          </div>
        </div>
      )}

      {games.length === 0 && (
        <div className="surface rounded-3xl p-10 border text-center" style={{ borderColor: "var(--border-dim)" }}>
          <p className="font-serif text-lg font-bold" style={{ color: "var(--text)" }}>The Parlor is being refurbished</p>
          <p className="text-sm mt-1" style={{ color: "var(--text-dim)" }}>Our games are briefly under revamp. Check back soon.</p>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {games.map((game, i) => (
          <Link key={game.id} href={game.href}>
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.04, duration: 0.22, ease: [0.23, 1, 0.32, 1] }}
              whileHover="hover"
              whileTap={{ scale: 0.985 }}
              className="relative h-full rounded-[1.75rem] sm:rounded-[2rem] p-5 sm:p-8 flex flex-col surface border transition-[box-shadow,border-color] duration-150 hover:shadow-lg cursor-pointer overflow-hidden group touch-manipulation select-none"
            >
              {/* Illustration Area */}
              <div className="absolute right-0 top-0 bottom-0 w-1/2 overflow-hidden rounded-r-[1.75rem] sm:rounded-r-[2rem] pointer-events-none">
                <div 
                  className="absolute -right-12 -top-12 w-64 h-64 rounded-full blur-xl opacity-15 transition-opacity duration-200 group-hover:opacity-30" 
                  style={{ backgroundColor: game.color }} 
                />
                
                <motion.div 
                  className="absolute right-4 sm:right-6 top-12 sm:top-16 text-6xl sm:text-7xl drop-shadow-2xl z-10"
                  variants={{
                    hover: { scale: 1.15, rotate: [0, -8, 8, -4, 4, 0], transition: { duration: 0.55 } }
                  }}
                >
                  {game.mainEmoji}
                </motion.div>
                
                <motion.div 
                  className="absolute right-20 sm:right-28 top-4 sm:top-6 text-3xl sm:text-4xl opacity-50 drop-shadow-md blur-[0.5px]"
                  animate={{ y: [0, -10, 0], rotate: [0, 5, 0] }}
                  transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
                >
                  {game.bgEmoji1}
                </motion.div>

                <motion.div 
                  className="absolute -right-2 top-28 sm:top-36 text-4xl sm:text-5xl opacity-60 drop-shadow-md blur-[0.5px]"
                  animate={{ y: [0, 10, 0], rotate: [0, -10, 0] }}
                  transition={{ duration: 5, repeat: Infinity, ease: "easeInOut", delay: 1 }}
                >
                  {game.bgEmoji2}
                </motion.div>
              </div>

              {/* Top Badge */}
              <div className="flex justify-between items-start mb-6 sm:mb-12 relative z-10">
                <div 
                  className="w-10 h-10 rounded-2xl flex items-center justify-center shadow-sm text-xl border"
                  style={{ backgroundColor: game.accentBg, color: game.color, borderColor: game.accentBorder }}
                >
                  {game.mainEmoji}
                </div>
                {"liveBadge" in game && game.liveBadge ? (
                  <span
                    className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider px-3 py-1.5 rounded-full text-white shadow-sm"
                    style={{ backgroundColor: "var(--olive)" }}
                  >
                    {game.liveBadge}
                  </span>
                ) : game.isNew ? (
                  <span className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider px-3 py-1.5 rounded-full text-white bg-black/90 shadow-sm">
                    <Sparkles size={10} /> New
                  </span>
                ) : null}
              </div>

              {/* Text Content */}
              <div className="flex-1 relative z-10 w-[70%] sm:w-[65%]">
                <h2 className="font-serif text-2xl sm:text-3xl font-bold mb-2 sm:mb-3 tracking-tight" style={{ color: "var(--text)" }}>
                  {game.title}
                </h2>
                <p className="text-xs sm:text-sm leading-relaxed mb-6 sm:mb-8" style={{ color: "var(--text-dim)" }}>
                  {game.description}
                </p>
              </div>

              {/* Bottom Footer */}
              <div className="flex items-center justify-between mt-auto relative z-10">
                <div className="flex flex-wrap gap-2 w-[80%]">
                  {game.tags.map(tag => (
                    <span 
                      key={tag} 
                      className="text-[10px] font-bold tracking-wide uppercase px-2.5 py-1.5 rounded-lg border"
                      style={{ backgroundColor: "var(--bg-base)", borderColor: "var(--border-dim)", color: "var(--text-dim)" }}
                    >
                      {tag}
                    </span>
                  ))}
                </div>
                <div className="w-10 h-10 rounded-full bg-[var(--text)] text-[var(--bg-card)] flex items-center justify-center shadow-md group-hover:scale-105 transition-transform shrink-0">
                  <ChevronRight size={16} strokeWidth={3} />
                </div>
              </div>
            </motion.div>
          </Link>
        ))}
      </div>

      <JsonLd data={gamesJsonLd()} />
      <JsonLd data={faqJsonLd(GAME_SEO_CONTENT.hub.faq)} />
      <JsonLd
        data={breadcrumbJsonLd([
          { name: "Fey", path: "/" },
          { name: "Smart Games", path: "/games" },
        ])}
      />
      <GameSeoGuide gameKey="hub" className="pb-12" />
    </div>
  );
}