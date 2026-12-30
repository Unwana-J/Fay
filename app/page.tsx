"use client";

import { useEffect, useState, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import Link from "next/link";
import {
  Zap, BookOpen, Mic, ArrowRight,
  Star, Shuffle, Sparkles, Compass,
  Gamepad2, ChevronRight, Flame, ShieldCheck,
  Target, Presentation, MessageSquareQuote, Trophy,
  Calculator, ScrollText, CheckCircle2, Radio, Calendar, Users,
} from "lucide-react";
import CategoryIcon from "@/components/ui/CategoryIcon";
import { useAppStore, getNext7ScheduleDays } from "@/store/useAppStore";
import { useClassroomStore } from "@/store/useClassroomStore";
import {
  computeEffectiveUnlockedSlot,
  getNextActionableSlotForUser,
  normalizeClassroomCode,
} from "@/lib/classroom-types";
import { getLevelForXP, getLevelProgress, getNextLevel, ACHIEVEMENTS } from "@/lib/achievements";
import { CATEGORY_COLORS, CATEGORY_ICONS, TOPIC_BANK, DIFFICULTY_LABELS, DIFFICULTY_XP, DIFFICULTY_BONUS_XP, type Difficulty } from "@/lib/topics";
import { relativeDate, getLast52Weeks, getDayOfWeek, todayStr } from "@/lib/utils";
import { cn } from "@/lib/utils";
import { useRouter } from "next/navigation";
import FeyLogo from "@/components/ui/FeyLogo";
import FocusCategoryModal from "@/components/dashboard/FocusCategoryModal";
import StreakCalendarModal from "@/components/ui/StreakCalendarModal";
import UserAvatar from "@/components/ui/UserAvatar";
import { getDailyQuests } from "@/lib/quests";
import { analytics } from "@/lib/analytics";
import { playSfx } from "@/lib/sound";
import { useFeatureStore } from "@/store/useFeatureStore";
import LandingPageView from "@/components/marketing/LandingPageView";
import IntentRouterView from "@/components/marketing/IntentRouterView";
import OnboardingModal from "@/components/auth/OnboardingModal";
import InstallAppCard from "@/components/notifications/InstallAppCard";
import InstalledReminderCard from "@/components/notifications/InstalledReminderCard";
import { useInitialOnboarded } from "@/components/ui/AppLayout";
import { shortCategoryName } from "@/lib/quant-plan";

const DAYS_ABBR = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

/* ─── Motivational copy & Wisdom Library ─────────────────────────── */
const HABIT_PROMPTS = [
  "Consistency beats intensity.",
  "Small efforts compound quickly.",
  "One concept at a time.",
  "Quiet progress is still progress.",
  "Curiosity has its own reason for existing.",
  "Thinking deeper is a super power.",
  "Make articulation a daily ritual.",
  "Focus on synthesis, not memorization.",
  "Your future self will thank you.",
  "Feed your mind daily.",
  "Great thinkers are lifelong learners.",
  "Stay curious, keep seeking.",
  "Build the discipline of explanation.",
];

const DAILY_QUOTES = [
  { quote: "The only true wisdom is in knowing you know nothing.", author: "Socrates" },
  { quote: "Learning never exhausts the mind.", author: "Leonardo da Vinci" },
  { quote: "I have no special talent. I am only passionately curious.", author: "Albert Einstein" },
  { quote: "The mind is not a vessel to be filled, but a fire to be kindled.", author: "Plutarch" },
  { quote: "To know that we know what we know, and to know that we do not know what we do not know, that is true knowledge.", author: "Copernicus" },
  { quote: "Education is not the learning of facts, but the training of the mind to think.", author: "Albert Einstein" },
  { quote: "We are what we repeatedly do. Excellence, then, is not an act, but a habit.", author: "Aristotle" },
  { quote: "An investment in knowledge pays the best interest.", author: "Benjamin Franklin" },
  { quote: "He who asks is a fool for five minutes, but he who does not ask remains a fool forever.", author: "Chinese Proverb" },
  { quote: "Real knowledge is to know the extent of one's ignorance.", author: "Confucius" },
  { quote: "The roots of education are bitter, but the fruit is sweet.", author: "Aristotle" },
  { quote: "Live as if you were to die tomorrow. Learn as if you were to live forever.", author: "Mahatma Gandhi" },
  { quote: "Tell me and I forget. Teach me and I remember. Involve me and I learn.", author: "Benjamin Franklin" },
  { quote: "The beautiful thing about learning is nobody can take it away from you.", author: "B.B. King" },
  { quote: "It is the mark of an educated mind to be able to entertain a thought without accepting it.", author: "Aristotle" },
  { quote: "Curiosity is the wick in the candle of learning.", author: "William Arthur Ward" },
  { quote: "Doubt is the origin of wisdom.", author: "René Descartes" },
  { quote: "Wonder is the beginning of wisdom.", author: "Socrates" },
  { quote: "Knowledge has to be improved, challenged, and increased constantly, or it vanishes.", author: "Peter Drucker" },
  { quote: "The important thing is not to stop questioning.", author: "Albert Einstein" },
  { quote: "An unexamined life is not worth living.", author: "Socrates" },
  { quote: "We do not write in order to be understood; we write in order to understand.", author: "C.S. Lewis" },
  { quote: "Self-education is, I firmly believe, the only kind of education there is.", author: "Isaac Asimov" },
  { quote: "I would rather have questions that can't be answered than answers that can't be questioned.", author: "Richard Feynman" },
  { quote: "Science is the belief in the ignorance of experts.", author: "Richard Feynman" },
];

function streakMessage(days: number, todayIndex: number) {
  if (days === 0) {
    return HABIT_PROMPTS[todayIndex % HABIT_PROMPTS.length];
  }
  if (days === 1) return "You started. Don't stop.";
  if (days < 5)  return "You're building a habit.";
  if (days < 10) return "You're getting sharper.";
  if (days < 21) return "This is becoming who you are.";
  return "You're in the top 5% of learners.";
}

/* ─── Activity heatmap ───────────────────────────────────────────── */
function ActivityHeatmap({
  researchDates,
  gameDates,
}: {
  researchDates: Set<string>;
  gameDates: Set<string>;
}) {
  const allDays = getLast52Weeks();

  const weeks: string[][] = [];
  let week: string[] = [];
  allDays.forEach((day, i) => {
    if (i === 0) for (let p = 0; p < getDayOfWeek(day); p++) week.push("");
    week.push(day);
    if (week.length === 7) { weeks.push(week); week = []; }
  });
  if (week.length > 0) weeks.push(week);

  return (
    <div className="overflow-x-auto pb-1">
      <div className="flex gap-0.5 min-w-max">
        {weeks.map((wk, wi) => (
          <div key={wi} className="flex flex-col gap-0.5">
            {wk.map((day, di) => {
              if (day === "") return <div key={di} className="w-[11px] h-[11px]" />;
              const isRes = researchDates.has(day);
              const isGm = gameDates.has(day);
              let bg = "rgba(68,78,44,0.06)";
              if (isRes && isGm) {
                bg = "linear-gradient(135deg, var(--terra) 50%, var(--olive) 50%)";
              } else if (isRes) {
                bg = "var(--terra)";
              } else if (isGm) {
                bg = "var(--olive)";
              }
              const titleText =
                isRes && isGm
                  ? `${day} · Research & Games`
                  : isRes
                  ? `${day} · Research Challenge`
                  : isGm
                  ? `${day} · Games`
                  : day;
              return (
                <div
                  key={di}
                  title={titleText}
                  className="w-[11px] h-[11px] rounded-[2px] transition-colors"
                  style={{
                    background: bg,
                    opacity: 1,
                  }}
                />
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}

/* ─── Weekly bar chart ───────────────────────────────────────────── */
function WeeklyBars({ sessions }: { sessions: Array<{ date: string }> }) {
  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (6 - i));
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    return { label: DAYS_ABBR[d.getDay()][0], count: sessions.filter((s) => s.date === key).length };
  });
  const max = Math.max(...days.map((d) => d.count), 1);

  return (
    <div className="flex items-end gap-1.5 h-10">
      {days.map((d, i) => (
        <div key={i} className="flex-1 flex flex-col items-center gap-1 h-full justify-end">
          <div className="w-full flex-1 flex items-end">
            <motion.div
              initial={{ scaleY: 0 }}
              animate={{ scaleY: Math.max(0.08, d.count / max) }}
              transition={{ delay: i * 0.03, duration: 0.26, ease: [0.23, 1, 0.32, 1] }}
              className="w-full h-full rounded-t-[3px] origin-bottom"
              style={{
                background: d.count > 0
                  ? "var(--terra)"
                  : "rgba(68,78,44,0.06)",
              }}
            />
          </div>
          <span className="text-[9px] font-mono" style={{ color: "var(--text-mute)" }}>{d.label}</span>
        </div>
      ))}
    </div>
  );
}

/* ─── Framer Motion Stagger Variants ──────────────────────────────── */
const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.04,
    }
  }
};

const cardVariants = {
  hidden: { opacity: 0, y: 12 },
  visible: {
    opacity: 1,
    y: 0,
    transition: {
      type: "spring",
      stiffness: 260,
      damping: 20
    }
  }
};

const tabContentVariants = {
  hidden: { opacity: 0, y: 6 },
  visible: {
    opacity: 1,
    y: 0,
    transition: {
      duration: 0.18,
      ease: [0.23, 1, 0.32, 1] as [number, number, number, number],
      staggerChildren: 0.035,
    }
  },
  exit: {
    opacity: 0,
    y: -4,
    transition: {
      duration: 0.1,
      ease: [0.23, 1, 0.32, 1] as [number, number, number, number],
    }
  }
};

/* ─── Dashboard ──────────────────────────────────────────────────── */
export default function Dashboard() {
  const router = useRouter();
  const initialOnboarded = useInitialOnboarded();
  const {
    profile,
    streak,
    sessions,
    triviaHistory = [],
    mathleticsHistory = [],
    quantPlan,
    articulateHistory = [],
    activeSession,
    settings,
    customTopics,
    startSession,
    claimedQuestIds,
    claimQuestXP,
    updateSettings,
    isOnboarded,
    pendingTopic,
    setPendingTopic,
    queuedTomorrowTopic,
    setQueuedTomorrowTopic,
    scheduledTopics = [],
    queueTopicNextAvailableDay,
    removeScheduledTopic,
    buyStreakShield,
  } = useAppStore();
  const difficultyMode: Difficulty = (settings.difficultyMode as Difficulty) ?? "Scholar";
  const level     = getLevelForXP(profile.xp);
  const nextLevel = getNextLevel(profile.xp);
  const { classrooms, submissionsByCode, fetchMyClassrooms } = useClassroomStore();

  useEffect(() => {
    if (isOnboarded && profile?.id) {
      fetchMyClassrooms(profile.id, profile.username);
    }
  }, [isOnboarded, profile?.id, profile?.username, fetchMyClassrooms]);

  const featuredClassroomInfo = useMemo(() => {
    const activeList = classrooms.filter((c) => c.status !== "completed");
    if (activeList.length === 0) return null;
    for (const c of activeList) {
      const code = normalizeClassroomCode(c.code);
      const subs = submissionsByCode[code] || [];
      const actionable = getNextActionableSlotForUser(c, subs, profile.id, profile.username);
      if (actionable) {
        return { classroom: c, subs, unlockedSlot: computeEffectiveUnlockedSlot(c, subs), actionable };
      }
    }
    const first = activeList[0];
    const firstSubs = submissionsByCode[normalizeClassroomCode(first.code)] || [];
    return {
      classroom: first,
      subs: firstSubs,
      unlockedSlot: computeEffectiveUnlockedSlot(first, firstSubs),
      actionable: null,
    };
  }, [classrooms, submissionsByCode, profile.id, profile.username]);
  const progress  = getLevelProgress(profile.xp);
  const [mounted, setMounted] = useState(false);
  const [showIntentModal, setShowIntentModal] = useState(false);
  const [showOnboardingModal, setShowOnboardingModal] = useState(false);
  const [onboardingInitialMode, setOnboardingInitialMode] = useState<"create" | "signin">("create");
  const [showStreakModal, setShowStreakModal] = useState(false);
  const [streakModalInitialTab, setStreakModalInitialTab] = useState<"calendar" | "friends">("calendar");

  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const cal = params.get("calendar");
    if (cal === "friends" || cal === "1") {
      setStreakModalInitialTab(cal === "friends" ? "friends" : "calendar");
      setShowStreakModal(true);
      params.delete("calendar");
      const nextSearch = params.toString();
      const nextUrl = `${window.location.pathname}${nextSearch ? `?${nextSearch}` : ""}${window.location.hash}`;
      window.history.replaceState({}, "", nextUrl);
    }
  }, []);
  const [skippedToday, setSkippedToday] = useState<string[]>([]);
  const [spinning, setSpinning] = useState(false);
  const [focusCategory, setFocusCategory] = useState<string | null>(null);
  const [showFocusModal, setShowFocusModal] = useState(false);
  const [spinOffset, setSpinOffset] = useState(0);
  const [activeTab, setActiveTab] = useState<"practice" | "parlor">("practice");
  const [dismissedTomorrowModal, setDismissedTomorrowModal] = useState(false);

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

  const { features, fetchFeatures } = useFeatureStore();

  useEffect(() => {
    setMounted(true);
    fetchFeatures();
    if (typeof window !== "undefined") {
      const urlParams = new URLSearchParams(window.location.search);
      if (urlParams.get("login") === "1") {
        setOnboardingInitialMode("signin");
        setShowOnboardingModal(true);
      } else if (urlParams.get("accepted") === "1" || urlParams.get("onboard") === "1") {
        setOnboardingInitialMode("create");
        setShowOnboardingModal(true);
      }
      if (urlParams.get("tab") === "parlor" || urlParams.get("parlor") === "1") {
        setActiveTab("parlor");
      }
    }
  }, [fetchFeatures]);

  if (!mounted && initialOnboarded) {
    return (
      <div
        aria-busy="true"
        aria-label="Loading dashboard"
        className="min-h-full md:min-h-dvh p-4 sm:p-8 max-w-5xl mx-auto animate-pulse"
      >
        <div className="mb-6 space-y-2.5">
          <div className="h-3.5 w-36 rounded bg-[var(--bg-card)] border border-[var(--border-dim)]" />
          <div className="h-9 w-72 max-w-full rounded-lg bg-[var(--bg-card)] border border-[var(--border-dim)]" />
          <div className="h-4 w-96 max-w-full rounded bg-[var(--bg-card)] border border-[var(--border-dim)]" />
        </div>
        <div className="h-56 rounded-2xl bg-[var(--bg-card)] border border-[var(--border-dim)] mb-5" />
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="h-40 rounded-2xl bg-[var(--bg-card)] border border-[var(--border-dim)]" />
          <div className="h-40 rounded-2xl bg-[var(--bg-card)] border border-[var(--border-dim)]" />
        </div>
      </div>
    );
  }

  if (!mounted || !isOnboarded) {
    return (
      <>
        <LandingPageView
          onStartClick={() => {
            setShowIntentModal(true);
          }}
          onLoginClick={() => {
            setOnboardingInitialMode("signin");
            setShowOnboardingModal(true);
          }}
        />
        {mounted && showIntentModal && (
          <IntentRouterView
            isModal
            onClose={() => setShowIntentModal(false)}
            onOpenOnboarding={(mode) => {
              setShowIntentModal(false);
              setOnboardingInitialMode(mode);
              setShowOnboardingModal(true);
            }}
          />
        )}
        {mounted && showOnboardingModal && (
          <OnboardingModal
            isOpen={true}
            initialMode={onboardingInitialMode}
            onClose={() => setShowOnboardingModal(false)}
          />
        )}
      </>
    );
  }

  const dailyQuests = getDailyQuests(sessions, streak, claimedQuestIds);

  function handleStartImpromptu() {
    const id = startSession(suggestedTopic, 0, "speaking");
    router.push(`/session/${id}`);
  }

  /* ── Stats ── */
  const totalResearchMin = sessions.reduce((a, s) => a + s.researchMinutes, 0);
  const totalSpeakSec    = sessions.reduce((a, s) => a + s.speakingSeconds, 0);
  const recentSessions   = sessions.slice(0, 4);
  const histMap: Record<string, number> = {};
  sessions.forEach((s) => { histMap[s.date] = (histMap[s.date] ?? 0) + 1; });
  const history = Object.entries(histMap).map(([date, count]) => ({ date, count }));

  /* ── Smart topic suggestion ────────────────────────────────────── */
  const completedTopicIds = new Set(sessions.map((s) => s.topicId));

  const todayIndex = (() => {
    const today = new Date();
    return today.getFullYear() * 10000 + (today.getMonth() + 1) * 100 + today.getDate();
  })();

  const allTopics = [...TOPIC_BANK, ...(customTopics || [])];

  const todayIso = todayStr();
  const next7Days = getNext7ScheduleDays(todayIso);
  const upcomingScheduled = (scheduledTopics || [])
    .filter((item) => next7Days.includes(item.date))
    .sort((a, b) => a.date.localeCompare(b.date));
  const todayScheduledItem = (scheduledTopics || []).find((item) => item.date === todayIso);
  const nextQueuedItem =
    todayScheduledItem ||
    (queuedTomorrowTopic && queuedTomorrowTopic.queuedDate !== todayIso
      ? { date: todayIso, topic: queuedTomorrowTopic.topic }
      : upcomingScheduled[0] ||
        (queuedTomorrowTopic ? { date: next7Days[0], topic: queuedTomorrowTopic.topic } : null));

  const isScheduledForToday = Boolean(
    nextQueuedItem &&
      (todayScheduledItem ||
        (queuedTomorrowTopic && queuedTomorrowTopic.queuedDate !== todayIso))
  );

  const suggestedTopic = (() => {
    // 0. If user accepted a topic from the landing spinner
    if (pendingTopic) {
      return pendingTopic;
    }

    // 0b. If user has a topic scheduled for today, promote it today!
    if (
      isScheduledForToday &&
      nextQueuedItem &&
      !completedTopicIds.has(nextQueuedItem.topic.id) &&
      !skippedToday.includes(nextQueuedItem.topic.id)
    ) {
      return nextQueuedItem.topic;
    }

    const excluded = new Set([...completedTopicIds, ...skippedToday]);

    // 1. If user chose a specific focus category via the modal
    if (focusCategory) {
      const focusPool = allTopics.filter(
        (t) => t.category === focusCategory && t.difficulty === difficultyMode && !excluded.has(t.id)
      );
      if (focusPool.length > 0) {
        return focusPool[(todayIndex + spinOffset) % focusPool.length];
      }
      // Fallback: ignore difficulty filter for this category if pool is empty
      const focusPoolAll = allTopics.filter((t) => t.category === focusCategory && !excluded.has(t.id));
      if (focusPoolAll.length > 0) {
        return focusPoolAll[(todayIndex + spinOffset) % focusPoolAll.length];
      }
      const focusPoolCompleted = allTopics.filter((t) => t.category === focusCategory);
      if (focusPoolCompleted.length > 0) {
        return focusPoolCompleted[(todayIndex + spinOffset) % focusPoolCompleted.length];
      }
    }

    // 2. User's active categories: prioritize favoriteCategories, then enabledCategories
    const userCategories =
      settings.favoriteCategories.length > 0
        ? settings.favoriteCategories
        : settings.enabledCategories.length > 0
        ? settings.enabledCategories
        : ["Artificial Intelligence", "Technology"];

    // Filter by both category AND difficulty mode
    let pool = allTopics.filter(
      (t) => userCategories.includes(t.category) && t.difficulty === difficultyMode && !excluded.has(t.id)
    );

    if (pool.length === 0 && settings.enabledCategories.length > 0) {
      pool = allTopics.filter(
        (t) => settings.enabledCategories.includes(t.category) && t.difficulty === difficultyMode && !excluded.has(t.id)
      );
    }

    // Fallback: relax difficulty filter if the mode pool is exhausted
    if (pool.length === 0) {
      pool = allTopics.filter(
        (t) => userCategories.includes(t.category) && !excluded.has(t.id)
      );
    }

    if (pool.length === 0) {
      pool = allTopics.filter(
        (t) => userCategories.includes(t.category) && !completedTopicIds.has(t.id)
      );
    }

    if (pool.length === 0) {
      pool = allTopics.filter((t) => userCategories.includes(t.category));
    }

    if (pool.length === 0) {
      pool = allTopics;
    }

    return pool[(todayIndex + spinOffset) % pool.length];
  })();

  function handleStartSuggested() {
    const id = startSession(suggestedTopic, settings.researchMin);
    router.push(`/session/${id}`);
  }

  function handleSkipTopic() {
    if (spinning) return;
    if (pendingTopic) {
      setPendingTopic(null);
    }
    analytics.trackRouletteSpun({
      category: suggestedTopic.category,
      difficulty: suggestedTopic.difficulty,
    });
    setSkippedToday((prev) => [...prev, suggestedTopic.id]);
    setSpinOffset((prev) => prev + 1);
    setSpinning(true);
    playSfx("spinTick");
    setTimeout(() => {
      setSpinning(false);
      playSfx("spinLand");
    }, 220);
  }

  function handleSelectFocus(category: string | null) {
    setFocusCategory(category);
    setSpinOffset((prev) => prev + 1);
    setSpinning(true);
    playSfx("spinTick");
    setTimeout(() => {
      setSpinning(false);
      playSfx("spinLand");
    }, 220);
  }

  const dailyQuote = DAILY_QUOTES[todayIndex % DAILY_QUOTES.length];
  const heroCat = activeSession ? activeSession.topic.category : suggestedTopic.category;
  const catColor = CATEGORY_COLORS[heroCat] || "var(--terra)";

  const enablePodium = features?.enablePodium ?? true;
  const enableTrivia = features?.enableTrivia ?? true;
  const enableArticulate = (features?.enableOnlineArticulate ?? true) || (features?.enablePassThePhone ?? true);
  const enableMathletics = features?.enableMathletics ?? true;
  const activeParlorCount = (enablePodium ? 1 : 0) + (enableArticulate ? 1 : 0) + (enableTrivia ? 1 : 0) + (enableMathletics ? 1 : 0);

  function renderParlorCards() {
    const parlorGames = [
      {
        id: "podium",
        title: "The Podium",
        description: "Spin a hot take, jot your angle, and present an AI-built 5-slide deck with friends.",
        mainEmoji: "🎤",
        bgEmoji1: "✨",
        bgEmoji2: "📊",
        href: "/podium",
        color: "var(--gold)",
        accentBg: "rgba(166, 124, 30, 0.12)",
        badge: "Party Slides",
        ctaLeft: "Present Deck",
        ctaRight: "Start",
        enabled: enablePodium,
      },
      {
        id: "articulate",
        title: "Online Articulate",
        description: "Fast-paced team word-describing game with live voice recognition and AI referee.",
        mainEmoji: "🎭",
        bgEmoji1: "⏳",
        bgEmoji2: "💬",
        href: "/play",
        color: "var(--terra)",
        accentBg: "rgba(122, 28, 46, 0.12)",
        badge: "Multiplayer",
        ctaLeft: "House Party",
        ctaRight: "Play Room",
        enabled: enableArticulate,
      },
      {
        id: "trivia",
        title: "Naija Trivia",
        description: "Timed quizzes across Nigerian history, culture, politics, and general knowledge.",
        mainEmoji: "🇳🇬",
        bgEmoji1: "🧠",
        bgEmoji2: "🥁",
        href: "/games/trivia",
        color: "var(--olive)",
        accentBg: "rgba(68, 78, 44, 0.12)",
        badge: "Trivia Arcade",
        ctaLeft: "Speed Quiz",
        ctaRight: "Challenge",
        enabled: enableTrivia,
      },
      {
        id: "mathletics",
        title: "Quant",
        description: "Daily mental math training, adaptive level checks, and 25s speed sprints.",
        mainEmoji: "📐",
        bgEmoji1: "🧮",
        bgEmoji2: "🎲",
        href: "/games/mathletics",
        color: "rgb(45, 106, 79)",
        accentBg: "rgba(45, 106, 79, 0.12)",
        badge: "Daily Quant",
        ctaLeft: "Daily Quant",
        ctaRight: "Speed Sprint",
        enabled: enableMathletics,
      },
    ].filter((g) => g.enabled);

    return (
      <div className={cn(
        "grid gap-4",
        parlorGames.length >= 2 ? "grid-cols-1 sm:grid-cols-2" : "grid-cols-1"
      )}>
        {parlorGames.map((game) => (
          <Link key={game.id} href={game.href} className="group block">
            <motion.div
              whileHover="hover"
              whileTap={{ scale: 0.985 }}
              className="p-5 sm:p-6 rounded-xl border h-full flex flex-col justify-between transition-[border-color,transform] duration-150 cursor-pointer relative overflow-hidden bg-[var(--bg-card)] hover:-translate-y-0.5 select-none shadow-[0_8px_24px_-16px_rgba(22,25,13,0.12)]"
              style={{ borderColor: "var(--border)" }}
            >
              {/* Playful Emoji Illustration Area (matching /games hub) */}
              <div className="absolute right-0 top-0 bottom-0 w-1/2 overflow-hidden rounded-r-xl pointer-events-none">
                <div
                  className="absolute -right-10 -top-10 w-48 h-48 rounded-full blur-xl opacity-15 transition-opacity duration-200 group-hover:opacity-30"
                  style={{ backgroundColor: game.color }}
                />

                <motion.div
                  className="absolute right-4 sm:right-5 top-10 sm:top-12 text-5xl sm:text-6xl drop-shadow-xl z-10"
                  variants={{
                    hover: { scale: 1.15, rotate: [0, -8, 8, -4, 4, 0], transition: { duration: 0.55 } },
                  }}
                >
                  {game.mainEmoji}
                </motion.div>

                <motion.div
                  className="absolute right-16 sm:right-24 top-3 sm:top-4 text-2xl sm:text-3xl opacity-50 drop-shadow-md blur-[0.5px]"
                  animate={{ y: [0, -8, 0], rotate: [0, 5, 0] }}
                  transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
                >
                  {game.bgEmoji1}
                </motion.div>

                <motion.div
                  className="absolute -right-1 top-24 sm:top-28 text-3xl sm:text-4xl opacity-60 drop-shadow-md blur-[0.5px]"
                  animate={{ y: [0, 8, 0], rotate: [0, -10, 0] }}
                  transition={{ duration: 5, repeat: Infinity, ease: "easeInOut", delay: 1 }}
                >
                  {game.bgEmoji2}
                </motion.div>
              </div>

              {/* Card Header & Copy */}
              <div className="relative z-10 max-w-[68%]">
                <div className="flex items-center gap-2.5 mb-3.5">
                  <div
                    className="w-10 h-10 rounded-xl flex items-center justify-center text-xl border-[1.5px] shrink-0"
                    style={{ background: game.accentBg, borderColor: game.color }}
                  >
                    {game.mainEmoji}
                  </div>
                  <span
                    className="text-[10px] font-mono font-bold uppercase tracking-wider px-2 py-0.5 rounded-md text-white"
                    style={{ backgroundColor: game.color }}
                  >
                    {game.badge}
                  </span>
                </div>
                <h4 className="font-serif font-bold text-lg mb-1.5 transition-colors" style={{ color: "var(--text)" }}>
                  {game.title}
                </h4>
                <p className="text-xs sm:text-sm leading-relaxed mb-5" style={{ color: "var(--text-dim)" }}>
                  {game.description}
                </p>
              </div>

              {/* Footer CTA */}
              <div
                className="relative z-10 pt-3 border-t flex items-center justify-between text-xs font-semibold"
                style={{ borderColor: "var(--border-dim)", color: game.color }}
              >
                <span>{game.ctaLeft}</span>
                <span className="flex items-center gap-1 group-hover:translate-x-0.5 transition-transform">
                  {game.ctaRight} <ChevronRight size={13} />
                </span>
              </div>
            </motion.div>
          </Link>
        ))}
      </div>
    );
  }

  const totalParlorRounds = triviaHistory.length + mathleticsHistory.length + articulateHistory.length;

  return (
    <motion.div
      variants={containerVariants}
      initial="hidden"
      animate="visible"
      className="min-h-full md:min-h-dvh p-4 sm:p-8 max-w-5xl mx-auto"
    >
      {/* ── Editorial Folio Header ── */}
      <motion.div variants={cardVariants} className="mb-5">
        <div className="flex flex-col gap-2.5 sm:gap-3">
          {/* Top metadata line: Date on left, Scholar status on right */}
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <p className="text-xs font-medium text-[var(--text-dim)] tracking-tight">
              {new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })}
            </p>

            {/* Compact Scholar Status Pill Lockup (Mobile-only — desktop Sidebar already shows profile & streak) */}
            <button
              type="button"
              onClick={() => setShowStreakModal(true)}
              title="View Streak Calendar & Scholar's Seals"
              aria-label="View streak details and calendar"
              className="md:hidden inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border border-[var(--border)] bg-[var(--bg-card)] hover:border-[var(--olive)] hover:bg-[var(--bg-panel)] transition-[border-color,background-color,transform] duration-150 cursor-pointer active:scale-[0.98] group select-none text-left"
            >
              <span className="w-1.5 h-1.5 rounded-full bg-[var(--olive)]" />
              <div className="text-xs font-medium">
                <span className="font-semibold text-[var(--text)]">{profile.username}</span>
                <span className="text-[var(--text-mute)] mx-1">·</span>
                <span className="text-[var(--olive)] font-semibold">{level.title}</span>
              </div>
              <span className="text-[var(--border)] font-bold">·</span>
              <span className="inline-flex items-center gap-1 font-bold text-xs text-[var(--terra)]">
                <Flame size={12} className="text-[var(--terra)] fill-[var(--terra)] shrink-0" />
                <span>{streak.current}d</span>
                {(streak.shields ?? 0) > 0 && (
                  <span className="inline-flex items-center gap-0.5 text-[var(--olive)]" title={`${streak.shields} Scholar's Seal active`}>
                    <ShieldCheck size={12} className="text-[var(--olive)]" />
                    <span className="text-[10px] font-mono">{streak.shields}</span>
                  </span>
                )}
              </span>
            </button>
          </div>

          {/* Lead Headline & Compact Epigraph */}
          <div>
            <h1
              className="font-serif font-normal leading-tight tracking-[-0.02em] text-[var(--text)]"
              style={{
                fontSize: "clamp(1.75rem, 3.6vw, 2.5rem)",
                fontFamily: "var(--font-serif), 'Lora', Georgia, serif",
              }}
            >
              {streakMessage(streak.current, todayIndex)}
            </h1>

            <p
              className="mt-1.5 text-xs sm:text-sm italic max-w-2xl leading-relaxed text-[var(--text-dim)]"
              style={{ fontFamily: "var(--font-serif), 'Lora', Georgia, serif" }}
            >
              &ldquo;{dailyQuote.quote}&rdquo;{" "}
              <span className="not-italic font-sans text-[11px] font-semibold text-[var(--text-mute)]">
                — {dailyQuote.author}
              </span>
            </p>
          </div>
        </div>
      </motion.div>

      {/* ── Bold Editorial Mode Switcher (Compact Tactile Segmented Pill + Hairline Anchor) ── */}
      <motion.div
        variants={cardVariants}
        className="mb-6 pb-4 border-b flex items-center justify-between gap-3 flex-wrap"
        style={{ borderColor: "var(--border-dim)" }}
      >
        <div
          role="tablist"
          aria-label="Dashboard mode"
          className="inline-flex w-full sm:w-auto items-center p-1 rounded-xl border-[1.5px] bg-[var(--bg-panel)] gap-1"
          style={{ borderColor: "var(--border)" }}
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "practice"}
            onClick={() => setActiveTab("practice")}
            className={cn(
              "relative flex-1 sm:flex-initial px-4 sm:px-5 py-2 rounded-[9px] text-sm sm:text-[15px] tracking-tight transition-colors flex items-center justify-center gap-2 cursor-pointer select-none active:scale-[0.98]",
              activeTab === "practice"
                ? "text-[var(--text)] font-extrabold"
                : "text-[var(--text-dim)] font-bold hover:text-[var(--text)]"
            )}
          >
            {activeTab === "practice" && (
              <motion.span
                layoutId="active-dashboard-tab"
                className="absolute inset-0 rounded-[9px] bg-[var(--bg-card)] border shadow-[0_1px_2px_rgba(22,25,13,0.08)]"
                style={{ borderColor: "var(--border)" }}
                transition={{ type: "spring", stiffness: 460, damping: 34 }}
              />
            )}
            <span className="relative z-10 flex items-center gap-2">
              <BookOpen
                size={16}
                strokeWidth={activeTab === "practice" ? 2.4 : 2}
                className={cn(
                  "shrink-0 transition-colors",
                  activeTab === "practice" ? "text-[var(--terra)]" : "text-[var(--text-dim)]"
                )}
              />
              <span>Daily Practice</span>
            </span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "parlor"}
            onClick={() => setActiveTab("parlor")}
            className={cn(
              "relative flex-1 sm:flex-initial px-4 sm:px-5 py-2 rounded-[9px] text-sm sm:text-[15px] tracking-tight transition-colors flex items-center justify-center gap-2 cursor-pointer select-none active:scale-[0.98]",
              activeTab === "parlor"
                ? "text-[var(--text)] font-extrabold"
                : "text-[var(--text-dim)] font-bold hover:text-[var(--text)]"
            )}
          >
            {activeTab === "parlor" && (
              <motion.span
                layoutId="active-dashboard-tab"
                className="absolute inset-0 rounded-[9px] bg-[var(--bg-card)] border shadow-[0_1px_2px_rgba(22,25,13,0.08)]"
                style={{ borderColor: "var(--border)" }}
                transition={{ type: "spring", stiffness: 460, damping: 34 }}
              />
            )}
            <span className="relative z-10 flex items-center gap-2">
              <Gamepad2
                size={16}
                strokeWidth={activeTab === "parlor" ? 2.4 : 2}
                className={cn(
                  "shrink-0 transition-colors",
                  activeTab === "parlor" ? "text-[var(--gold)]" : "text-[var(--text-dim)]"
                )}
              />
              <span>The Parlor</span>
              <span
                className="text-[11px] font-mono font-bold px-1.5 py-0.5 rounded-md leading-none"
                style={{
                  background: activeTab === "parlor" ? "var(--gold)" : "var(--bg-input)",
                  color: activeTab === "parlor" ? "#FFFFFF" : "var(--text-dim)",
                }}
              >
                {activeParlorCount}
              </span>
            </span>
          </button>
        </div>

        {/* Contextual right-side utility */}
        <div className="hidden sm:flex items-center">
          {activeTab === "parlor" ? (
            <Link
              href="/games"
              className="text-xs font-mono font-bold flex items-center gap-1 text-[var(--gold)] hover:underline"
            >
              <span>Full Games Hub</span>
              <ChevronRight size={13} />
            </Link>
          ) : (
            <span className="text-xs font-mono font-medium text-[var(--text-mute)]">
              15m Research · 90s Voice
            </span>
          )}
        </div>
      </motion.div>

      {/* ── Animated Tab Content Transition ── */}
      <AnimatePresence mode="popLayout">
        {activeTab === "parlor" ? (
          <motion.div
            key="parlor-tab-content"
            variants={tabContentVariants}
            initial="hidden"
            animate="visible"
            exit="exit"
            className="space-y-6"
          >
            {/* Clean non-nested 2x2 Parlor Game Grid */}
            {renderParlorCards()}

            {/* Parlor Stats — De-boxed hairline editorial strip */}
            <div className="pt-5 border-t" style={{ borderColor: "var(--border)" }}>
              <div className="flex items-center justify-between gap-2 mb-4 flex-wrap">
                <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-[var(--text-mute)]">
                  Your Parlor Stats
                </span>
                <Link
                  href="/games"
                  className="text-xs font-mono font-semibold text-[var(--olive)] hover:underline inline-flex items-center gap-1"
                >
                  <span>Explore All Games</span>
                  <ChevronRight size={12} />
                </Link>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-y-4 gap-x-6 sm:divide-x divide-[var(--border-dim)]">
                <div>
                  <div className="text-xs text-[var(--text-mute)] mb-0.5">Total Rounds</div>
                  <div className="font-mono text-2xl font-semibold text-[var(--text)]">{totalParlorRounds}</div>
                </div>
                <div className="sm:pl-6">
                  <div className="text-xs text-[var(--text-mute)] mb-0.5">Naija Trivia</div>
                  <div className="font-mono text-2xl font-semibold text-[var(--olive)]">{triviaHistory.length}</div>
                </div>
                <div className="sm:pl-6">
                  <div className="text-xs text-[var(--text-mute)] mb-0.5">Quant Duels</div>
                  <div className="font-mono text-2xl font-semibold text-emerald-700">{mathleticsHistory.length}</div>
                </div>
                <div className="sm:pl-6">
                  <div className="text-xs text-[var(--text-mute)] mb-0.5">Articulate</div>
                  <div className="font-mono text-2xl font-semibold text-[var(--terra)]">{articulateHistory.length}</div>
                </div>
              </div>
            </div>
          </motion.div>
        ) : (
        <motion.div
          key="practice-tab-content"
          variants={tabContentVariants}
          initial="hidden"
          animate="visible"
          exit="exit"
        >
          {/* ── Day 0 Welcome Note (Quiet editorial margin note — doesn't compete with the Hero card) ── */}
          {sessions.length === 0 && (
            <div
              className="pl-4 py-1 mb-5 border-l-2"
              style={{ borderColor: "var(--terra)" }}
            >
              <div className="font-mono text-[11px] uppercase tracking-[0.12em] text-[var(--olive)] mb-0.5">
                Welcome, {profile.username || "Scholar"} · First Vocal Sprint
              </div>
              <p className="text-xs sm:text-sm leading-relaxed text-[var(--text-dim)]">
                Pick today&apos;s topic below, sketch your key points in 15 minutes, and explain them simply in your own voice under 90 seconds.
              </p>
            </div>
          )}
          {/* ── Top-of-Dashboard 7-Day Schedule Strip (Above the Hero Card!) ── */}
          {!activeSession && nextQueuedItem && !isScheduledForToday && (
            <motion.div
              variants={cardVariants}
              className="rounded-2xl p-4 sm:p-5 mb-5 border-[1.5px] flex flex-col sm:flex-row sm:items-center justify-between gap-3.5 shadow-xs"
              style={{
                background: "rgba(68, 78, 44, 0.08)",
                borderColor: "var(--olive)",
              }}
            >
              <div className="flex items-start gap-3 min-w-0 flex-1">
                <div className="w-9 h-9 rounded-xl flex items-center justify-center bg-[var(--olive)]/15 border border-[var(--olive)]/30 shrink-0 mt-0.5 sm:mt-0">
                  <Calendar size={16} className="text-[var(--olive)]" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap mb-0.5">
                    <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-[var(--olive)]">
                      7-Day Schedule ({Math.max(1, upcomingScheduled.length)}/7 Planned)
                    </span>
                    <span className="text-[10px] font-mono text-[var(--text-mute)]">
                      · Next:{" "}
                      {new Date(nextQueuedItem.date + "T00:00:00").toLocaleDateString("en-US", {
                        weekday: "short",
                        month: "short",
                        day: "numeric",
                      })}{" "}
                      · {nextQueuedItem.topic.difficulty}
                    </span>
                  </div>
                  <p className="font-serif font-bold text-sm sm:text-base leading-snug" style={{ color: "var(--text)" }}>
                    {nextQueuedItem.topic.text}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0 flex-wrap">
                <Link
                  href="/library?tab=schedule"
                  className="px-3.5 py-2 rounded-xl text-xs font-mono font-semibold border border-[var(--olive)] bg-[var(--bg-card)] hover:bg-[var(--olive)] hover:text-white text-[var(--olive)] whitespace-nowrap transition-colors"
                >
                  Manage Schedule
                </Link>
              </div>
            </motion.div>
          )}

          {/* First-launch reminder setup inside installed PWA */}
          <InstalledReminderCard
            userId={profile.id || "local-scholar"}
            streak={streak.current}
            categories={
              settings.favoriteCategories?.length
                ? settings.favoriteCategories
                : settings.enabledCategories
            }
          />

          {/* ── The Centerpiece: Today's Feynman Inquiry (The one elevated broadside card) ── */}
          <motion.div
            variants={cardVariants}
            className="rounded-xl p-5 sm:p-8 md:p-9 mb-8 relative overflow-hidden border shadow-[0_14px_36px_-18px_rgba(22,25,13,0.14)]"
            style={{
              background: "#FCFBF8",
              borderColor: "var(--border)",
            }}
          >
            <div className="absolute inset-x-0 top-0 h-1 bg-[var(--terra)] pointer-events-none" aria-hidden="true" />
        {activeSession ? (
          /* Resume in-progress session */
          <div>
            <div className="flex items-center justify-between gap-3 mb-4 pb-3 border-b" style={{ borderColor: "var(--border-dim)" }}>
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-[var(--terra)] animate-pulse" />
                <span className="text-xs font-bold tracking-wider uppercase text-[var(--terra)] font-mono">
                  Active Session in Progress
                </span>
              </div>
              <span className="text-xs font-medium text-[var(--text-mute)]">
                Pick up where you left off
              </span>
            </div>
            <div className="flex items-center justify-between flex-wrap gap-4">
              <div>
                <p
                  className="font-serif font-bold text-2xl sm:text-3xl"
                  style={{ color: "var(--text)", lineHeight: 1.25, maxWidth: "52ch", fontFamily: "var(--font-serif), 'Lora', Georgia, serif" }}
                >
                  {activeSession.topic.text}
                </p>
                <div className="flex items-center gap-2 mt-3.5">
                  <span className="tag tag-terra capitalize font-bold">{activeSession.stage}</span>
                  <span
                    className="tag font-bold inline-flex items-center gap-1.5"
                    style={{
                      backgroundColor: `${catColor}15`,
                      color: catColor,
                      border: `1px solid ${catColor}35`,
                    }}
                  >
                    <CategoryIcon category={heroCat} size={13} />
                    <span>{heroCat}</span>
                  </span>
                </div>
              </div>
              <Link href={`/session/${activeSession.id}`}>
                <button className="btn-terra whitespace-nowrap text-sm sm:text-base px-6 py-3.5 shadow-none">
                  Resume Session <ArrowRight size={16} />
                </button>
              </Link>
            </div>
          </div>
        ) : (
          /* Suggested topic */
          <div>
            {/* Unified Metadata + Focus + Difficulty Control Row */}
            <div className="flex items-center justify-between gap-2.5 mb-5 pb-3.5 border-b flex-wrap" style={{ borderColor: "var(--border-dim)" }}>
              <div className="flex items-center gap-2 flex-wrap">
                <span
                  className="tag font-bold font-mono text-xs px-2.5 py-1 inline-flex items-center gap-1.5"
                  style={{
                    backgroundColor: `${catColor}15`,
                    color: catColor,
                    border: `1px solid ${catColor}35`,
                  }}
                >
                  <CategoryIcon category={heroCat} size={13} />
                  <span>{heroCat}</span>
                </span>
                <span className="tag tag-gold font-mono text-xs px-2.5 py-1">
                  +{DIFFICULTY_XP[suggestedTopic.difficulty as Difficulty] ?? 150} XP
                  {DIFFICULTY_BONUS_XP[suggestedTopic.difficulty as Difficulty] > 0 && (
                    <span className="ml-1 opacity-70">
                      (+{DIFFICULTY_BONUS_XP[suggestedTopic.difficulty as Difficulty]})
                    </span>
                  )}
                </span>

                {/* Single purposeful Focus selector pill */}
                <button
                  type="button"
                  onClick={() => setShowFocusModal(true)}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-mono transition-[border-color,background-color] duration-150 surface hover:border-[var(--olive-br)] hover:bg-[var(--bg-input)]/50 cursor-pointer border"
                  style={{
                    borderColor: focusCategory ? catColor : "var(--border)",
                    backgroundColor: focusCategory ? `${catColor}12` : undefined,
                  }}
                  title="Select or focus specific categories"
                >
                  <FeyLogo size={13} spinning={spinning} />
                  <span style={{ color: focusCategory ? catColor : "var(--text)" }}>
                    {focusCategory ? focusCategory : "All Disciplines"}
                  </span>
                  <span className="text-[10px] opacity-60">▾</span>
                </button>

                {focusCategory && (
                  <button
                    type="button"
                    onClick={() => handleSelectFocus(null)}
                    className="text-xs font-mono text-[var(--text-mute)] hover:text-[var(--terra)] transition-colors px-1 cursor-pointer"
                    title="Reset focus to all categories"
                  >
                    ✕
                  </button>
                )}
              </div>

              {/* Compact inline Difficulty Mode Toggle */}
              <div
                className="inline-flex items-center p-0.5 rounded-lg border bg-[var(--bg-base)]"
                style={{ borderColor: "var(--border-dim)" }}
                role="group"
                aria-label="Topic difficulty"
              >
                {(["Novice", "Scholar", "Expert"] as Difficulty[]).map((mode) => {
                  const isActive = difficultyMode === mode;
                  const meta = DIFFICULTY_LABELS[mode];
                  return (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => updateSettings({ difficultyMode: mode })}
                      title={meta.description}
                      className={cn(
                        "px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer",
                        isActive
                          ? "bg-[var(--terra)] text-white"
                          : "text-[var(--text-dim)] hover:text-[var(--text)]"
                      )}
                    >
                      {meta.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Accepted Challenge Banner from Landing Page */}
            {pendingTopic && suggestedTopic.id === pendingTopic.id && (
              <div
                className="mb-4 p-3.5 rounded-2xl border-[1.5px] flex items-center justify-between gap-3 flex-wrap"
                style={{
                  background: "rgba(122, 28, 46, 0.05)",
                  borderColor: "var(--terra)",
                }}
              >
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-lg flex items-center justify-center bg-[var(--terra)]/15 border border-[var(--terra)]/30 shrink-0">
                    <Target size={16} className="text-[var(--terra)]" />
                  </div>
                  <div>
                    <div className="text-xs font-bold uppercase tracking-wider text-[var(--terra)]">
                      Your Accepted Challenge
                    </div>
                    <div className="text-xs text-[var(--text-dim)]">
                      You accepted this topic from the parlor roulette. Ready to articulate?
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setPendingTopic(null)}
                  className="text-xs font-semibold underline underline-offset-4 cursor-pointer text-[var(--text-mute)]"
                >
                  Clear & use today&apos;s daily topic
                </button>
              </div>
            )}

            {/* Queued Yesterday Banner (Next-Day Return Commitment Fulfilled) */}
            {nextQueuedItem &&
              isScheduledForToday &&
              suggestedTopic.id === nextQueuedItem.topic.id && (
                <div
                  className="mb-4 p-4 rounded-2xl border-[1.5px] flex items-center justify-between gap-3 flex-wrap"
                  style={{
                    background: "rgba(122, 28, 46, 0.06)",
                    borderColor: "var(--terra)",
                  }}
                >
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl flex items-center justify-center bg-[var(--terra)]/15 border border-[var(--terra)]/30 shrink-0">
                      <Calendar size={17} className="text-[var(--terra)]" />
                    </div>
                    <div>
                      <div className="text-xs font-bold uppercase tracking-wider text-[var(--terra)]">
                        Welcome Back, {profile.username || "Scholar"} · Your Scheduled Topic is Ready
                      </div>
                      <div className="text-xs text-[var(--text-dim)]">
                        You planned this <strong>{nextQueuedItem.topic.difficulty}</strong> topic for today in your 7-Day Schedule. Keep your commitment and start now.
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleStartSuggested}
                      className="btn-terra px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                    >
                      <span>Start Scheduled Topic</span>
                      <ArrowRight size={13} />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        removeScheduledTopic(nextQueuedItem.date);
                        setQueuedTomorrowTopic(null);
                      }}
                      className="text-xs font-semibold underline underline-offset-4 cursor-pointer text-[var(--text-mute)] px-2"
                    >
                      Dismiss
                    </button>
                  </div>
                </div>
              )}

            {/* The Question in classic editorial typography with instant keyed swap */}
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.p
                key={suggestedTopic.id}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.16, ease: [0.23, 1, 0.32, 1] }}
                className="font-serif font-medium mb-3 tracking-[-0.015em] text-[var(--text)]"
                style={{
                  fontSize: "clamp(1.5rem, 3.2vw, 2.25rem)",
                  lineHeight: 1.25,
                  maxWidth: "52ch",
                  fontFamily: "var(--font-serif), 'Lora', Georgia, serif",
                }}
              >
                {suggestedTopic.text}
              </motion.p>
            </AnimatePresence>

            {/* Feynman challenge prompt */}
            <p
              className="text-sm sm:text-base font-serif italic mb-6 max-w-2xl leading-relaxed text-[var(--text-dim)]"
              style={{ fontFamily: "var(--font-serif), 'Lora', Georgia, serif" }}
            >
              Can you break down the essential concepts of this topic and articulate them simply in your own voice under 90 seconds?
            </p>

            {/* Action Bar — Signature Solid Maroon Anchor Block */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:flex-wrap gap-2.5 sm:gap-3 pt-4 border-t" style={{ borderColor: "var(--border-dim)" }}>
              <button
                onClick={handleStartSuggested}
                className="btn-terra w-full sm:w-auto whitespace-nowrap shrink-0 text-sm sm:text-base font-bold px-6 py-3.5 shadow-none"
              >
                <span>
                  {nextQueuedItem &&
                  nextQueuedItem.date <= todayIso &&
                  suggestedTopic.id === nextQueuedItem.topic.id
                    ? "Start Scheduled Topic (15m)"
                    : "Begin Research (15m)"}
                </span>
                <ArrowRight size={16} className="shrink-0" />
              </button>

              <div className="grid grid-cols-2 sm:flex sm:items-center gap-2 w-full sm:w-auto">
                <button
                  onClick={handleStartImpromptu}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-[var(--border)] bg-[var(--bg-card)] hover:bg-[var(--bg-base)] text-xs font-semibold text-[var(--text)] whitespace-nowrap transition-[transform,background-color,border-color] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] active:scale-[0.97] cursor-pointer"
                  title="Already know the concept? Skip research and articulate immediately"
                >
                  <Zap size={14} className="text-[var(--gold)] shrink-0" />
                  <span>Impromptu (90s)</span>
                </button>

                <button
                  onClick={handleSkipTopic}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-[var(--border)] bg-[var(--bg-base)] hover:bg-[var(--bg-card)] text-xs font-semibold text-[var(--text-dim)] hover:text-[var(--text)] whitespace-nowrap transition-[transform,background-color,color] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] active:scale-[0.97] cursor-pointer"
                  title="Pick another question from your preferences"
                >
                  <Shuffle size={14} className="shrink-0" />
                  <span>Next Topic</span>
                </button>
              </div>

              {!upcomingScheduled.some((s) => s.topic.id === suggestedTopic.id) &&
                upcomingScheduled.length < 7 && (
                  <button
                    type="button"
                    onClick={() => {
                      queueTopicNextAvailableDay(suggestedTopic);
                    }}
                    className="w-full sm:w-auto sm:ml-auto inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-[var(--olive)]/40 bg-[var(--bg-card)] hover:border-[var(--olive)] text-xs font-semibold text-[var(--olive)] whitespace-nowrap transition-[transform,border-color,background-color] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] active:scale-[0.97] cursor-pointer"
                    title="Add this question to your next open day in your 7-Day Study Schedule"
                  >
                    <Calendar size={14} className="shrink-0" />
                    <span>
                      {upcomingScheduled.length === 0
                        ? "Queue for Tomorrow"
                        : `Schedule Next Day (${upcomingScheduled.length}/7)`}
                    </span>
                  </button>
                )}
            </div>
          </div>
        )}
      </motion.div>

      {/* ── Active Classroom Circle Surfacing (or quiet hairline invitation) ── */}
      {featuredClassroomInfo ? (
        <motion.div
          variants={cardVariants}
          className="rounded-xl p-4 sm:p-5 mb-8 border flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-[var(--bg-card)]"
          style={{
            borderColor: featuredClassroomInfo.actionable ? "var(--olive)" : "var(--border)",
          }}
        >
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 flex-wrap mb-1">
              <span className="font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--olive)]">
                Classroom · Topic {featuredClassroomInfo.unlockedSlot} of {featuredClassroomInfo.classroom.totalTopics}
              </span>
              <span className="text-[var(--text-mute)]">·</span>
              <span className="text-xs font-serif font-semibold" style={{ color: "var(--text)" }}>
                {featuredClassroomInfo.classroom.title}
              </span>
            </div>
            <p className="text-xs sm:text-sm leading-snug truncate" style={{ color: "var(--text-dim)" }}>
              {featuredClassroomInfo.actionable
                ? `Your turn on "${featuredClassroomInfo.actionable.topicText}" — record yours to unlock circle audio.`
                : `Caught up on Topic ${featuredClassroomInfo.unlockedSlot} · Waiting on friends to unlock the next prompt.`}
            </p>
          </div>
          <Link
            href={`/classroom/${featuredClassroomInfo.classroom.code}`}
            className={cn(
              "px-4 py-2.5 rounded-lg text-xs font-mono font-bold whitespace-nowrap shrink-0 text-center transition-transform active:scale-[0.98]",
              featuredClassroomInfo.actionable
                ? "btn-terra !rounded-lg"
                : "border border-[var(--olive)] text-[var(--olive)] hover:bg-[var(--olive)] hover:text-white"
            )}
          >
            {featuredClassroomInfo.actionable
              ? `Record Topic ${featuredClassroomInfo.actionable.slotNumber}`
              : "Open Classroom"}
          </Link>
        </motion.div>
      ) : (
        <motion.div
          variants={cardVariants}
          className="py-4 mb-8 border-y flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          style={{ borderColor: "var(--border-dim)" }}
        >
          <div className="min-w-0">
            <div className="text-sm font-serif font-medium" style={{ color: "var(--text)" }}>
              Start a 7-Day Friend Classroom
            </div>
            <div className="text-xs mt-0.5" style={{ color: "var(--text-dim)" }}>
              Pick shared topics with close friends, speak daily, and unlock each other&apos;s voice takes.
            </div>
          </div>
          <Link
            href="/classroom"
            className="font-mono text-xs uppercase tracking-[0.1em] underline underline-offset-4 text-[var(--olive)] hover:text-[var(--terra)] whitespace-nowrap shrink-0 transition-colors"
          >
            Open Classroom →
          </Link>
        </motion.div>
      )}

      {/* ── Next-Day Scheduled Topic Login Reminder Modal ── */}
      <AnimatePresence>
        {!activeSession &&
          nextQueuedItem &&
          nextQueuedItem.date <= todayIso &&
          !dismissedTomorrowModal && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setDismissedTomorrowModal(true)}
              className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-xs"
            >
              <motion.div
                initial={{ scale: 0.94, opacity: 0, y: 14 }}
                animate={{ scale: 1, opacity: 1, y: 0 }}
                exit={{ scale: 0.94, opacity: 0, y: 14 }}
                onClick={(e) => e.stopPropagation()}
                className="w-full max-w-lg rounded-3xl p-6 sm:p-7 border-[1.5px] surface-raised shadow-2xl"
                style={{
                  background: "var(--bg-card)",
                  borderColor: "var(--terra)",
                }}
              >
                <div className="flex items-center justify-between gap-2 mb-3">
                  <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[var(--terra)]/10 border border-[var(--terra)]/30 text-[11px] font-mono font-bold uppercase tracking-wider text-[var(--terra)]">
                    <Calendar size={13} />
                    <span>Scheduled for Today · Ready</span>
                  </div>
                  <span className="tag tag-olive text-[11px] font-mono">
                    {nextQueuedItem.topic.difficulty} Level
                  </span>
                </div>

                <h3 className="font-serif font-bold text-xl sm:text-2xl mb-1.5" style={{ color: "var(--text)" }}>
                  Welcome back, {profile.username || "Scholar"}!
                </h3>
                <p className="text-xs sm:text-sm mb-4 leading-relaxed" style={{ color: "var(--text-dim)" }}>
                  You picked this <strong>{nextQueuedItem.topic.category}</strong> topic in your 7-Day Study Schedule for today. Ready to follow through?
                </p>

                <div
                  className="rounded-2xl p-4 sm:p-5 border mb-5"
                  style={{
                    background: "var(--bg-panel)",
                    borderColor: "var(--border)",
                  }}
                >
                  <div className="text-[10px] font-mono uppercase tracking-wider font-bold text-[var(--olive)] mb-1">
                    {nextQueuedItem.topic.category} · +{DIFFICULTY_XP[nextQueuedItem.topic.difficulty as Difficulty] ?? 150} XP
                  </div>
                  <p className="font-serif font-bold text-base sm:text-lg leading-snug" style={{ color: "var(--text)" }}>
                    {nextQueuedItem.topic.text}
                  </p>
                </div>

                <div className="flex flex-col sm:flex-row gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      const t = nextQueuedItem.topic;
                      setDismissedTomorrowModal(true);
                      removeScheduledTopic(nextQueuedItem.date);
                      const id = startSession(t, settings.researchMin);
                      router.push(`/session/${id}`);
                    }}
                    className="btn-terra flex-1 py-3.5 px-5 rounded-xl font-bold text-xs sm:text-sm flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <span>Start Scheduled Topic (15m)</span>
                    <ArrowRight size={15} />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const t = nextQueuedItem.topic;
                      setDismissedTomorrowModal(true);
                      removeScheduledTopic(nextQueuedItem.date);
                      const id = startSession(t, 0, "speaking");
                      router.push(`/session/${id}`);
                    }}
                    className="py-3.5 px-4 rounded-xl border border-[var(--border)] bg-[var(--bg-panel)] hover:border-[var(--olive)] text-xs sm:text-sm font-semibold text-[var(--text)] flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                  >
                    <Zap size={14} className="text-[var(--gold)]" />
                    <span>Impromptu (90s)</span>
                  </button>
                </div>

                <div className="mt-3 pt-3 border-t flex items-center justify-between text-xs flex-wrap gap-2" style={{ borderColor: "var(--border-dim)" }}>
                  <button
                    type="button"
                    onClick={() => setDismissedTomorrowModal(true)}
                    className="font-medium text-[var(--text-dim)] hover:text-[var(--text)] cursor-pointer"
                  >
                    Keep on dashboard for later today
                  </button>
                  <div className="flex items-center gap-3">
                    <Link
                      href="/classroom?tab=schedule"
                      onClick={() => setDismissedTomorrowModal(true)}
                      className="font-medium text-[var(--olive)] hover:underline"
                    >
                      View 7-Day Schedule
                    </Link>
                    <button
                      type="button"
                      onClick={() => {
                        setDismissedTomorrowModal(true);
                        removeScheduledTopic(nextQueuedItem.date);
                      }}
                      className="font-medium text-[var(--text-mute)] hover:text-[var(--red)] cursor-pointer"
                    >
                      Clear slot
                    </button>
                  </div>
                </div>
              </motion.div>
            </motion.div>
          )}
      </AnimatePresence>

      {/* ── Day 0 Orientation Guide: Distinct Background Rhythm ── */}
      {sessions.length === 0 && (
        <motion.div
          variants={cardVariants}
          className="rounded-2xl p-6 mb-6 border-[1.5px] bg-[var(--bg-panel)]/35"
          style={{ borderColor: "var(--border)" }}
        >
          <div className="flex items-center justify-between mb-4 flex-wrap gap-2">
            <div>
              <span className="text-xs font-bold text-[var(--olive)] block mb-1">
                The Feynman Ritual
              </span>
              <h3 className="font-serif text-lg sm:text-xl font-bold" style={{ color: "var(--text)" }}>
                How your articulation practice works
              </h3>
            </div>
            <span className="text-xs font-semibold px-2.5 py-1 rounded-md bg-[var(--bg-card)] border border-[var(--border)] text-[var(--text-dim)]">
              First Sprint
            </span>
          </div>

          <div className="grid md:grid-cols-3 gap-3.5 pt-1">
            <div className="p-4 rounded-xl border-[1.5px] bg-[var(--bg-card)]" style={{ borderColor: "var(--border)" }}>
              <div className="text-xs font-bold mb-1.5 flex items-center gap-2 text-[var(--terra)]">
                <span>01</span>
                <span>Deep Research (15m)</span>
              </div>
              <p className="text-xs leading-relaxed text-[var(--text-dim)]">
                Read the prompt, outline core tenets in the distraction-free editor, and organize key analogies without rote memorization.
              </p>
            </div>

            <div className="p-4 rounded-xl border-[1.5px] bg-[var(--bg-card)]" style={{ borderColor: "var(--border)" }}>
              <div className="text-xs font-bold mb-1.5 flex items-center gap-2 text-[var(--olive)]">
                <span>02</span>
                <span>Vocal Synthesis (90s)</span>
              </div>
              <p className="text-xs leading-relaxed text-[var(--text-dim)]">
                Explain the concept aloud under pressure using real microphone capture. Listen back, re-record if needed, and refine your delivery.
              </p>
            </div>

            <div className="p-4 rounded-xl border-[1.5px] bg-[var(--bg-card)]" style={{ borderColor: "var(--border)" }}>
              <div className="text-xs font-bold mb-1.5 flex items-center gap-2 text-[var(--gold)]">
                <span>03</span>
                <span>Reflect & Expand</span>
              </div>
              <p className="text-xs leading-relaxed text-[var(--text-dim)]">
                Rate your understanding. Each completed sprint unlocks new nodes on your interactive Constellation Graph and lights up your activity ledger.
              </p>
            </div>
          </div>
        </motion.div>
      )}

      {/* ── Active Quant Practice Plan Reminder ── */}
      {enableMathletics && quantPlan?.activePlan && (() => {
        const plan = quantPlan.activePlan;
        const today = todayStr();
        const doneCount = plan.completedDates.length;
        const doneToday = plan.completedDates.includes(today);
        const planFinished = doneCount >= plan.durationDays;
        const needsRecheck = planFinished && !plan.recheckAssessment;
        const displayDay = Math.min(doneCount + (doneToday ? 0 : 1), plan.durationDays);
        const progressPct = Math.min(100, Math.round((doneCount / plan.durationDays) * 100));

        return (
          <motion.div
            variants={cardVariants}
            className="mb-8 rounded-2xl border p-5 bg-[var(--bg-card)]"
            style={{ borderColor: doneToday && !needsRecheck ? "var(--border-dim)" : "var(--olive)" }}
          >
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex items-center gap-2">
                  {doneToday && !needsRecheck ? (
                    <CheckCircle2 className="w-4 h-4 shrink-0" style={{ color: "var(--olive)" }} />
                  ) : (
                    <Target className="w-4 h-4 shrink-0" style={{ color: "var(--olive)" }} />
                  )}
                  <span
                    className="text-[11px] font-semibold uppercase tracking-wider"
                    style={{ color: "var(--olive-text)" }}
                  >
                    Daily Quant ·{" "}
                    {planFinished ? "Plan Complete" : `Day ${displayDay} of ${plan.durationDays}`}
                  </span>
                </div>

                <h3 className="font-serif font-semibold text-base text-[var(--text)]">
                  {needsRecheck
                    ? "Take your Level Re-Check to see your progress"
                    : doneToday
                    ? `Day ${doneCount} of ${plan.durationDays} complete`
                    : `${plan.dailyQuestionCount} focused questions ready (~${plan.dailyQuestionCount <= 5 ? 2 : plan.dailyQuestionCount <= 7 ? 3 : 5} min)`}
                </h3>

                <p className="text-xs text-[var(--text-dim)] truncate">
                  Focus: {plan.focusCategories.map(shortCategoryName).join(" · ")}
                </p>
              </div>

              <Link
                href={
                  needsRecheck
                    ? "/games/mathletics?tab=plan&start=recheck"
                    : doneToday
                    ? "/games/mathletics?tab=plan"
                    : "/games/mathletics?tab=plan&start=practice"
                }
                className="px-4 py-2 rounded-xl text-xs font-semibold shrink-0 transition-opacity hover:opacity-90"
                style={
                  doneToday && !needsRecheck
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
                {needsRecheck
                  ? "Take Re-Check"
                  : doneToday
                  ? "View Plan"
                  : "Start Today's Practice"}
              </Link>
            </div>

            <div className="mt-3.5 flex items-center gap-3">
              <div
                className="h-1.5 flex-1 rounded-full overflow-hidden"
                style={{ background: "var(--border-dim)" }}
              >
                <div
                  className="h-full rounded-full transition-all duration-500"
                  style={{ width: `${progressPct}%`, background: "var(--olive)" }}
                />
              </div>
              <span className="font-mono text-[11px] text-[var(--text-mute)] shrink-0">
                {doneCount}/{plan.durationDays} days
              </span>
            </div>
          </motion.div>
        );
      })()}

      {/* ── Daily Quests (De-boxed editorial notebook checklist) ── */}
      <motion.div
        variants={cardVariants}
        className="mb-8 pt-6 border-t"
        style={{ borderColor: "var(--border)" }}
      >
        <div className="flex items-baseline justify-between mb-4 flex-wrap gap-2">
          <div className="flex items-baseline gap-2.5">
            <h2 className="font-serif font-medium text-lg text-[var(--text)]">
              Daily Quests
            </h2>
            <span className="font-mono text-[11px] text-[var(--text-mute)]">
              Resets at midnight
            </span>
          </div>

          <span className="font-mono text-xs text-[var(--text-dim)]">
            {dailyQuests.filter((q) => q.completed).length}/{dailyQuests.length} fulfilled
          </span>
        </div>

        <div className="divide-y border-y" style={{ borderColor: "var(--border-dim)" }}>
          {dailyQuests.map((quest) => {
            const isDone = quest.completed;
            const isClaimed = quest.claimed;

            return (
              <div
                key={quest.id}
                className="py-3.5 flex items-center justify-between gap-4"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline gap-2 flex-wrap">
                    <span className="text-sm font-serif font-medium" style={{ color: "var(--text)" }}>
                      {quest.title}
                    </span>
                    <span className="font-mono text-[11px]" style={{ color: "var(--gold)" }}>
                      +{quest.rewardXP} XP
                    </span>
                  </div>
                  <p className="text-xs mt-0.5 text-[var(--text-dim)]">
                    {quest.description}
                  </p>
                </div>

                {/* Status & Claim Button */}
                <div className="flex items-center gap-3 shrink-0">
                  <span className="text-xs font-mono text-[var(--text-mute)] hidden sm:inline">
                    {quest.current}/{quest.target} {quest.key === "vocal-conviction" ? "s" : ""}
                  </span>

                  {isClaimed ? (
                    <motion.span
                      initial={{ opacity: 0, scale: 0.9, y: 3 }}
                      animate={{ opacity: 1, scale: 1, y: 0 }}
                      transition={{ duration: 0.18, ease: [0.23, 1, 0.32, 1] }}
                      className="text-xs font-mono font-semibold text-[var(--olive-br)]"
                    >
                      ✓ Claimed
                    </motion.span>
                  ) : isDone ? (
                    <button
                      type="button"
                      onClick={() => {
                        claimQuestXP(quest.id, quest.rewardXP);
                        playSfx("claim");
                      }}
                      className="px-3 py-1.5 rounded-lg text-xs font-semibold text-white transition-[opacity,transform] duration-150 hover:opacity-90 active:scale-95 cursor-pointer"
                      style={{ background: "var(--gold)" }}
                    >
                      Claim +{quest.rewardXP} XP
                    </button>
                  ) : (
                    <span className="text-xs font-mono text-[var(--text-mute)]">
                      {quest.current}/{quest.target}
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </motion.div>

      {/* ── Consolidated Study Stats (De-boxed hairline strip directly on paper) ── */}
      <motion.div
        variants={cardVariants}
        className="py-5 mb-8 border-y"
        style={{ borderColor: "var(--border-dim)" }}
      >
        <div className="grid grid-cols-2 md:grid-cols-4 gap-y-5 gap-x-6 md:divide-x divide-[var(--border-dim)]">
          <div className="text-left">
            <span className="text-xs text-[var(--text-mute)] block mb-1">
              Completed Sprints
            </span>
            <span className="font-mono text-2xl font-semibold" style={{ color: "var(--text)" }}>
              {sessions.length}
            </span>
            <span className="text-[11px] text-[var(--text-mute)] block mt-0.5">
              sessions recorded
            </span>
          </div>

          <div className="md:pl-6 text-left">
            <span className="text-xs text-[var(--text-mute)] block mb-1">
              Research Time
            </span>
            <span className="font-mono text-2xl font-semibold" style={{ color: "var(--text)" }}>
              {totalResearchMin >= 60
                ? `${Math.floor(totalResearchMin / 60)}h ${totalResearchMin % 60}m`
                : `${totalResearchMin}m`}
            </span>
            <span className="text-[11px] text-[var(--text-mute)] block mt-0.5">
              reading &amp; notes
            </span>
          </div>

          <div className="md:pl-6 text-left">
            <span className="text-xs text-[var(--text-mute)] block mb-1">
              Speaking Time
            </span>
            <span className="font-mono text-2xl font-semibold" style={{ color: "var(--text)" }}>
              {Math.round(totalSpeakSec / 60)}m
            </span>
            <span className="text-[11px] text-[var(--text-mute)] block mt-0.5">
              spoken articulation
            </span>
          </div>

          <div className="md:pl-6 text-left">
            <span className="text-xs text-[var(--text-mute)] block mb-1">
              Total XP
            </span>
            <span className="font-mono text-2xl font-semibold" style={{ color: "var(--gold)" }}>
              {profile.xp.toLocaleString()}
            </span>
            <span className="text-[11px] text-[var(--text-mute)] block mt-0.5">
              {level.title}
            </span>
          </div>
        </div>
      </motion.div>

      {/* ── Day 0 Milestone Tracker vs. Active Activity Heatmap ── */}
      {activityDates.size === 0 ? (
        <motion.div
          variants={cardVariants}
          className="surface rounded-2xl p-6 mb-6 border-[1.5px] text-center py-8"
          style={{ borderColor: "var(--border)" }}
        >
          <div className="w-12 h-12 rounded-2xl mx-auto mb-3 flex items-center justify-center border border-[var(--border)] bg-[var(--bg-input)]/40">
            <Compass size={24} className="text-[var(--olive)] opacity-70" />
          </div>
          <h4 className="font-serif font-bold text-base mb-1" style={{ color: "var(--text)" }}>
            Your Activity Streak
          </h4>
          <p className="text-xs max-w-md mx-auto leading-relaxed" style={{ color: "var(--text-dim)" }}>
            Complete your first 90-second voice sprint above to activate your daily habit streak, light up your Constellation graph, and record your vocal progress.
          </p>
        </motion.div>
      ) : (
        /* Active Scholar: Genuine Activity Heatmap & Weekly Rhythm */
        <div className="grid lg:grid-cols-3 gap-3 mb-6">
          <motion.div
            variants={cardVariants}
            className="lg:col-span-2 surface rounded-2xl p-5 border-[1.5px]"
            style={{ borderColor: "var(--border)" }}
          >
            <div className="flex items-center justify-between mb-4">
              <span className="font-serif font-semibold text-sm" style={{ color: "var(--text)" }}>
                Your Activity
              </span>
              <span className="text-xs font-mono font-medium" style={{ color: "var(--text-mute)" }}>
                {activityDates.size} active {activityDates.size === 1 ? "day" : "days"}
              </span>
            </div>
            <ActivityHeatmap researchDates={researchDates} gameDates={gameDates} />
            <div className="flex flex-wrap items-center justify-end gap-3 mt-3 text-[10px] font-mono font-semibold" style={{ color: "var(--text-mute)" }}>
              <div className="flex items-center gap-1.5">
                <div className="w-2.5 h-2.5 rounded-[2px]" style={{ background: "var(--terra)" }} />
                <span>Research Challenge</span>
              </div>
              <div className="flex items-center gap-1.5">
                <div className="w-2.5 h-2.5 rounded-[2px]" style={{ background: "var(--olive)" }} />
                <span>Games</span>
              </div>
              <div className="flex items-center gap-1.5">
                <div
                  className="w-2.5 h-2.5 rounded-[2px]"
                  style={{ background: "linear-gradient(135deg, var(--terra) 50%, var(--olive) 50%)" }}
                />
                <span>Both</span>
              </div>
            </div>
          </motion.div>

          <motion.div
            variants={cardVariants}
            className="surface rounded-2xl p-5 border-[1.5px]"
            style={{ borderColor: "var(--border)" }}
          >
            <div className="font-serif font-semibold text-sm mb-4" style={{ color: "var(--text)" }}>
              This Week
            </div>
            <WeeklyBars sessions={sessions} />

            <div className="mt-5 pt-4" style={{ borderTop: "1.5px solid var(--border-dim)" }}>
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-mono font-medium" style={{ color: "var(--text-mute)" }}>Level {level.level}</span>
                {nextLevel && (
                  <span className="text-xs font-mono font-medium" style={{ color: "var(--text-mute)" }}>→ Lv {level.level + 1}</span>
                )}
              </div>
              <div className="h-1.5 rounded-full overflow-hidden border border-[var(--border-dim)]" style={{ background: "var(--bg-input)" }}>
                <motion.div
                  className="h-full w-full rounded-full origin-left"
                  style={{ background: "var(--gold)" }}
                  initial={{ scaleX: 0 }}
                  animate={{ scaleX: Math.max(0, Math.min(1, progress / 100)) }}
                  transition={{ duration: 0.28, ease: [0.23, 1, 0.32, 1] }}
                />
              </div>
              <div className="text-xs font-mono font-semibold mt-1.5" style={{ color: "var(--text-dim)" }}>{level.title}</div>
            </div>
          </motion.div>
        </div>
      )}

      {/* ── Recent sessions + Achievements (De-boxed editorial columns) ── */}
      <div className="grid lg:grid-cols-2 gap-8 pt-6 border-t" style={{ borderColor: "var(--border)" }}>
        {/* Recent sessions */}
        <motion.div variants={cardVariants} className="min-w-0">
          <div className="flex items-baseline justify-between mb-4">
            <h2 className="font-serif font-medium text-lg" style={{ color: "var(--text)" }}>
              Recent Sprints
            </h2>
            <Link href="/classroom?tab=recordings">
              <span className="font-mono text-xs hover:underline cursor-pointer" style={{ color: "var(--terra)" }}>
                View in Classroom →
              </span>
            </Link>
          </div>

          {recentSessions.length === 0 ? (
            <div className="py-8 text-center">
              <div className="w-11 h-11 rounded-xl mx-auto mb-2.5 flex items-center justify-center border border-[var(--border)] bg-[var(--bg-input)]/30">
                <Mic size={20} className="text-[var(--olive)] opacity-60" />
              </div>
              <p className="font-serif text-sm italic" style={{ color: "var(--text-dim)" }}>
                No speeches recorded yet.
              </p>
              <p className="text-xs font-medium mt-1" style={{ color: "var(--text-mute)" }}>
                Complete today&apos;s topic above to record your first synthesis.
              </p>
            </div>
          ) : (
            <div className="space-y-0">
              {recentSessions.map((s, i) => (
                <div
                  key={s.id}
                  className="flex items-start gap-3 py-3"
                  style={{
                    borderBottom: i < recentSessions.length - 1 ? "1px solid var(--border-dim)" : "none",
                  }}
                >
                  <div
                    className="w-7 h-7 rounded-md flex items-center justify-center text-sm flex-shrink-0 mt-0.5"
                    style={{
                      background: `${CATEGORY_COLORS[s.category] || "var(--bg-input)"}15`,
                      border: `1px solid ${CATEGORY_COLORS[s.category] || "var(--border)"}35`
                    }}
                  >
                    <CategoryIcon category={s.category} size={14} style={{ color: CATEGORY_COLORS[s.category] || "var(--olive)" }} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p
                      className="text-sm font-serif font-medium leading-snug truncate"
                      style={{ color: "var(--text)" }}
                    >
                      {s.topicText}
                    </p>
                    <div className="flex items-center gap-2 mt-1">
                      <span className="text-[11px] font-mono text-[var(--text-mute)]">{relativeDate(s.date)}</span>
                      <span className="text-[var(--text-mute)] text-[10px]">·</span>
                      <span className="tag tag-gold font-mono" style={{ fontSize: "10px", padding: "1px 5px" }}>
                        +{s.xpEarned} XP
                      </span>
                    </div>
                  </div>
                  <div className="flex gap-0.5 mt-0.5">
                    {[1, 2, 3, 4, 5].map((i) => (
                      <Star
                        key={i}
                        size={10}
                        className={i <= s.ratings.confidence ? "" : "opacity-15"}
                        style={{ color: i <= s.ratings.confidence ? "var(--gold)" : "var(--text-mute)" }}
                        fill={i <= s.ratings.confidence ? "var(--gold)" : "none"}
                      />
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </motion.div>

        {/* Achievements */}
        <motion.div variants={cardVariants} className="min-w-0">
          <div className="flex items-baseline justify-between mb-4">
            <h2 className="font-serif font-medium text-lg" style={{ color: "var(--text)" }}>
              Achievements
            </h2>
            <span className="text-xs font-mono font-medium" style={{ color: "var(--text-mute)" }}>
              {profile.unlockedAchievements.length}/{ACHIEVEMENTS.length}
            </span>
          </div>
          <div className="grid grid-cols-3 gap-2">
            {ACHIEVEMENTS.slice(0, 9).map((ach) => {
              const unlocked = profile.unlockedAchievements.includes(ach.id);
              return (
                <div
                  key={ach.id}
                  title={`${ach.title}: ${ach.description}`}
                  className="rounded-xl p-2.5 text-center transition-all"
                  style={{
                    background: unlocked ? "rgba(92,106,54,0.06)" : "var(--bg-input)/35",
                    border: `1.5px solid ${unlocked ? "rgba(68,78,44,0.28)" : "var(--border-dim)"}`,
                    opacity: unlocked ? 1 : 0.45,
                    filter: unlocked ? "none" : "grayscale(1)",
                  }}
                >
                  <div className="text-xl mb-1">{ach.icon}</div>
                  <div
                    className="text-[10px] font-semibold leading-tight truncate"
                    style={{ color: unlocked ? "var(--text)" : "var(--text-mute)" }}
                  >
                    {ach.title}
                  </div>
                </div>
              );
            })}
          </div>
          {profile.unlockedAchievements.length === 0 && (
            <p className="mt-3 text-xs text-center" style={{ color: "var(--text-mute)" }}>
              Complete sessions to unlock your first achievement.
            </p>
          )}
        </motion.div>
      </div>

          {/* ── Quiet Hairline Footer Companion Callout ── */}
          {activeParlorCount > 0 && (
            <motion.div
              variants={cardVariants}
              className="mt-10 pt-6 border-t flex items-center justify-between gap-4 flex-wrap"
              style={{ borderColor: "var(--border-dim)" }}
            >
              <div>
                <div className="font-serif font-medium text-base" style={{ color: "var(--text)" }}>
                  Want to practice with peers?
                </div>
                <div className="text-xs mt-0.5" style={{ color: "var(--text-dim)" }}>
                  Head to The Parlor for party slides, multiplayer word guessing, speed trivia &amp; mental math.
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setActiveTab("parlor");
                  document.getElementById("fey-mobile-scroll")?.scrollTo({ top: 0, behavior: "smooth" });
                  window.scrollTo({ top: 0, behavior: "smooth" });
                }}
                className="font-mono text-xs uppercase tracking-[0.1em] underline underline-offset-4 text-[var(--terra)] hover:opacity-80 flex items-center gap-1 cursor-pointer transition-opacity"
              >
                <span>Enter The Parlor</span>
                <ChevronRight size={13} />
              </button>
            </motion.div>
          )}

          {/* Subtle dismissible PWA Install prompt for returning users */}
          <InstallAppCard variant="banner" source="dashboard" />
        </motion.div>
      )}
      </AnimatePresence>

      {/* Topic Focus Modal */}
      <FocusCategoryModal
        isOpen={showFocusModal}
        onClose={() => setShowFocusModal(false)}
        activeFocus={focusCategory}
        onSelectFocus={handleSelectFocus}
      />

      {/* Streak Calendar & Loss Aversion Modal */}
      <AnimatePresence>
        {showStreakModal && (
          <StreakCalendarModal
            onClose={() => {
              setShowStreakModal(false);
              setStreakModalInitialTab("calendar");
            }}
            streakCurrent={streak.current}
            streakLongest={streak.longest}
            streakLastDate={streak.lastDate}
            streakShields={streak.shields ?? 1}
            profileXp={profile.xp}
            onBuyShield={() => {
              const purchased = buyStreakShield();
              if (purchased) playSfx("stamp");
              return purchased;
            }}
            activityDates={activityDates}
            researchDates={researchDates}
            gameDates={gameDates}
            initialTab={streakModalInitialTab}
          />
        )}
      </AnimatePresence>
    </motion.div>
  );
}
