"use client";

import React, { useState, useEffect, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Target,
  CheckCircle2,
  XCircle,
  Clock,
  BookOpen,
  RotateCcw,
  TrendingUp,
  SlidersHorizontal,
  Bookmark,
  Check,
  BellRing,
  ChevronDown,
  ChevronUp,
  Award,
  Swords,
  Trash2,
  Timer,
  Crown,
  PenLine,
} from "lucide-react";
import confetti from "canvas-confetti";
import { MathView } from "@/components/math/MathView";
import { playSfx } from "@/lib/sound";
import { todayStr, daysBetween } from "@/lib/utils";
import {
  MATHLETICS_CATEGORIES,
  getMathleticsQuestionById,
  type MathleticsCategory,
  type MathleticsQuestion,
} from "@/lib/mathletics-questions";
import {
  INITIAL_QUANT_PLAN_STATE,
  buildDiagnosticRound1,
  buildDiagnosticRound2,
  scoreDiagnosticAssessment,
  inferAssessmentFromHistory,
  recommendFocusCategories,
  buildDailyPracticeQuestions,
  shortCategoryName,
  tierLabel,
  mergeQuantTokenIntoCategories,
  type QuantAnswerRecord,
  type QuantAssessmentSnapshot,
  type DailyPracticeItem,
  type QuantMasteryTier,
} from "@/lib/quant-plan";
import { useAppStore } from "@/store/useAppStore";
import ReminderOptInCard from "@/components/notifications/ReminderOptInCard";
import CalendarReminderCard from "@/components/notifications/CalendarReminderCard";
import {
  recordPracticeForReminders,
  getPushEnvironment,
  getPromptState,
} from "@/lib/push-notifications";

interface QuantPracticePlanProps {
  onSwitchToArena: () => void;
  onOpenLeagues?: () => void;
  onOpenTitans?: () => void;
  onCreateDuel?: () => void;
  bestScoreLabel?: string;
  bestAgilityScore?: number;
  activeLeagueCount?: number;
  initialAction?: "practice" | "diagnostic" | "recheck" | null;
  onConsumeInitialAction?: () => void;
}

type PlanView =
  | "hub"
  | "diagnostic"
  | "diagnostic_result"
  | "setup"
  | "practice"
  | "practice_summary";

function tierBadgeStyle(tier: QuantMasteryTier): { bg: string; color: string } {
  switch (tier) {
    case "foundation":
      return { bg: "rgba(181, 58, 58, 0.12)", color: "var(--red)" };
    case "building":
      return { bg: "rgba(166, 124, 30, 0.14)", color: "var(--gold)" };
    case "solid":
      return { bg: "rgba(68, 78, 44, 0.14)", color: "var(--olive-text)" };
    case "strong":
      return { bg: "rgba(68, 78, 44, 0.22)", color: "var(--olive-text)" };
  }
}

export default function QuantPracticePlan({
  onSwitchToArena,
  onOpenLeagues,
  onOpenTitans,
  onCreateDuel,
  bestScoreLabel,
  bestAgilityScore = 0,
  activeLeagueCount = 0,
  initialAction,
  onConsumeInitialAction,
}: QuantPracticePlanProps) {
  const {
    profile,
    streak,
    settings,
    mathleticsHistory,
    seenMathleticsQuestionIds,
    quantPlan: rawQuantPlan,
    saveQuantAssessment,
    startQuantPracticePlan,
    updateQuantPracticePlan,
    completeQuantPracticeSession,
    endQuantPracticePlan,
    removeQuantMissedQuestion,
    saveQuantQuestionNote,
  } = useAppStore();

  const quantPlan = rawQuantPlan || INITIAL_QUANT_PLAN_STATE;
  const activePlan = quantPlan.activePlan;
  const today = todayStr();

  const [view, setView] = useState<PlanView>(() => {
    if (initialAction === "practice" && activePlan) return "practice";
    if (initialAction === "diagnostic" || initialAction === "recheck") return "diagnostic";
    return "hub";
  });
  const [showNotebook, setShowNotebook] = useState(false);
  const [notebookGroupBy, setNotebookGroupBy] = useState<"period" | "topic">("period");
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [editingNoteDraft, setEditingNoteDraft] = useState("");
  const [showReminderPrompt, setShowReminderPrompt] = useState(false);
  const [isEditingExisting, setIsEditingExisting] = useState(false);

  // ── Diagnostic state (12-question 2-step adaptive check) ──────────────────
  const [diagIsRecheck, setDiagIsRecheck] = useState(() => initialAction === "recheck");
  const [diagQuestions, setDiagQuestions] = useState<MathleticsQuestion[]>(() => {
    if (initialAction === "diagnostic" || initialAction === "recheck") {
      const exclude =
        initialAction === "recheck" ? activePlan?.baselineAssessment?.questionIds || [] : [];
      return buildDiagnosticRound1(exclude);
    }
    return [];
  });
  const [diagIndex, setDiagIndex] = useState(0);
  const [diagSelected, setDiagSelected] = useState<number | null>(null);
  const [diagRevealed, setDiagRevealed] = useState(false);
  const [diagAnswers, setDiagAnswers] = useState<QuantAnswerRecord[]>([]);
  const [diagResult, setDiagResult] = useState<QuantAssessmentSnapshot | null>(null);
  const [diagBaselineBeforeRecheck, setDiagBaselineBeforeRecheck] =
    useState<QuantAssessmentSnapshot | null>(() =>
      initialAction === "recheck"
        ? activePlan?.baselineAssessment ?? quantPlan.latestAssessment
        : null
    );

  // ── Practice session state (untimed, balanced 60/25/15) ───────────────────
  const [practiceItems, setPracticeItems] = useState<DailyPracticeItem[]>(() => {
    if (initialAction === "practice" && activePlan) {
      return buildDailyPracticeQuestions({
        plan: activePlan,
        categorySkills: quantPlan.categorySkills,
        missedQueue: quantPlan.missedQueue || [],
        seenIds: seenMathleticsQuestionIds || [],
        today,
      });
    }
    return [];
  });

  useEffect(() => {
    if (initialAction) {
      onConsumeInitialAction?.();
    }
  }, [initialAction, onConsumeInitialAction]);
  const [practiceIndex, setPracticeIndex] = useState(0);
  const [practiceSelected, setPracticeSelected] = useState<number | null>(null);
  const [practiceRevealed, setPracticeRevealed] = useState(false);
  const [practiceMarkedTricky, setPracticeMarkedTricky] = useState(false);
  const [practiceNote, setPracticeNote] = useState("");
  const [practiceAnswers, setPracticeAnswers] = useState<QuantAnswerRecord[]>([]);
  const [practiceIsExtra, setPracticeIsExtra] = useState(false);
  const [practiceIsRecovery, setPracticeIsRecovery] = useState(false);
  const [practiceSummary, setPracticeSummary] = useState<{
    correct: number;
    total: number;
    xpEarned: number;
    dayNumber: number;
    planJustCompleted: boolean;
    missedQuestions: MathleticsQuestion[];
    isRecovery: boolean;
  } | null>(null);

  // ── Plan Setup state ──────────────────────────────────────────────────────
  const [draftDuration, setDraftDuration] = useState<7 | 14 | 30>(14);
  const [draftDailyCount, setDraftDailyCount] = useState<5 | 7 | 10>(7);
  const [draftFocus, setDraftFocus] = useState<MathleticsCategory[]>(() =>
    recommendFocusCategories(quantPlan.categorySkills, 3)
  );

  // ── Soft Stopwatch (counts up per question, never penalizes) ──────────────
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  useEffect(() => {
    const active =
      (view === "diagnostic" && !diagRevealed) ||
      (view === "practice" && !practiceRevealed);
    if (!active) return;
    const id = window.setInterval(() => {
      setElapsedSeconds((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [view, diagIndex, diagRevealed, practiceIndex, practiceRevealed]);

  // Helper: sync active Quant plan metadata into existing push subscription
  const syncPushWithPlan = (
    planOverride: typeof activePlan,
    markPracticedNow: boolean
  ) => {
    const mergedCats = mergeQuantTokenIntoCategories(
      settings.enabledCategories,
      planOverride
    );
    recordPracticeForReminders({
      streak: streak.current,
      categories: mergedCats,
      userId: profile.id,
      ...(markPracticedNow ? {} : { skipLastPracticed: true }),
    }).catch(() => {});
  };

  // Can we infer a starter profile from past Arena rounds?
  const canInferFromHistory = useMemo(() => {
    const inferred = inferAssessmentFromHistory(mathleticsHistory);
    return Boolean(inferred);
  }, [mathleticsHistory]);

  const completedToday = Boolean(
    activePlan && activePlan.completedDates.includes(today)
  );
  const daysCompleted = activePlan ? activePlan.completedDates.length : 0;
  const planFinishedDays = Boolean(
    activePlan && daysCompleted >= activePlan.durationDays
  );

  const pushReminderStatus = (() => {
    if (typeof window === "undefined") return "unknown";
    const env = getPushEnvironment();
    if (env === "unsupported") return "unsupported";
    if (env === "ios-needs-install") return "ios-needs-install";
    const state = getPromptState();
    if (state?.status === "accepted" && Notification.permission === "granted") {
      return "active";
    }
    return "available";
  })();

  // ── Actions: Start Diagnostic ─────────────────────────────────────────────
  const handleStartDiagnostic = (isRecheck = false) => {
    const exclude = isRecheck ? activePlan?.baselineAssessment?.questionIds || [] : [];
    const round1 = buildDiagnosticRound1(exclude);
    setDiagIsRecheck(isRecheck);
    setDiagBaselineBeforeRecheck(
      isRecheck ? activePlan?.baselineAssessment ?? quantPlan.latestAssessment : null
    );
    setDiagQuestions(round1);
    setDiagIndex(0);
    setDiagSelected(null);
    setDiagRevealed(false);
    setDiagAnswers([]);
    setDiagResult(null);
    setElapsedSeconds(0);
    setView("diagnostic");
    playSfx("click");
  };

  const handleDiagAnswer = (optionIdx: number) => {
    if (diagRevealed) return;
    const q = diagQuestions[diagIndex];
    if (!q) return;
    const isCorrect = optionIdx === q.answer;
    const spent = Math.max(1, elapsedSeconds);

    setDiagSelected(optionIdx);
    setDiagRevealed(true);
    setDiagAnswers((prev) => [
      ...prev,
      { question: q, isCorrect, timeSpentSeconds: spent },
    ]);
    playSfx(isCorrect ? "correct" : "wrong");
  };

  const handleDiagNext = () => {
    // Finished Round 1 (6 Medium questions) -> adaptively build Round 2 (6 Easy/Hard)
    if (diagIndex === 5 && diagQuestions.length === 6) {
      const round1Results = diagAnswers.map((a) => ({
        category: a.question.category,
        isCorrect: a.isCorrect,
      }));
      const exclude = [
        ...diagQuestions.map((q) => q.id),
        ...(diagIsRecheck ? activePlan?.baselineAssessment?.questionIds || [] : []),
      ];
      const round2 = buildDiagnosticRound2(round1Results, exclude);
      setDiagQuestions((prev) => [...prev, ...round2]);
      setDiagIndex(6);
      setDiagSelected(null);
      setDiagRevealed(false);
      setElapsedSeconds(0);
      return;
    }

    if (diagIndex + 1 < diagQuestions.length) {
      setDiagIndex((i) => i + 1);
      setDiagSelected(null);
      setDiagRevealed(false);
      setElapsedSeconds(0);
      return;
    }

    // Complete diagnostic
    const snapshot = scoreDiagnosticAssessment(diagAnswers, today);
    saveQuantAssessment(snapshot, diagAnswers, diagIsRecheck);
    setDiagResult(snapshot);
    setDraftFocus(recommendFocusCategories(snapshot.categories, 3));
    setView("diagnostic_result");
    syncPushWithPlan(diagIsRecheck ? null : activePlan, true);
    confetti({ particleCount: 55, spread: 60, origin: { y: 0.65 } });
  };

  // ── Actions: Infer from Arena History ─────────────────────────────────────
  const handleInferFromHistory = () => {
    const inferred = inferAssessmentFromHistory(mathleticsHistory, today);
    if (!inferred) return;
    saveQuantAssessment(inferred, undefined, false);
    setDraftFocus(recommendFocusCategories(inferred.categories, 3));
    setIsEditingExisting(false);
    setView("setup");
    playSfx("click");
  };

  // ── Actions: Open Manual / Edit Setup ─────────────────────────────────────
  const handleOpenSetup = (editing = false) => {
    setIsEditingExisting(editing);
    if (editing && activePlan) {
      setDraftDuration(activePlan.durationDays);
      setDraftDailyCount(activePlan.dailyQuestionCount);
      setDraftFocus(activePlan.focusCategories);
    } else {
      setDraftDuration(14);
      setDraftDailyCount(7);
      const recommended = recommendFocusCategories(quantPlan.categorySkills, 3);
      setDraftFocus(recommended);
    }
    setView("setup");
    playSfx("click");
  };

  const toggleDraftCategory = (cat: MathleticsCategory) => {
    setDraftFocus((prev) => {
      if (prev.includes(cat)) {
        return prev.length > 1 ? prev.filter((c) => c !== cat) : prev;
      }
      return [...prev, cat];
    });
  };

  const handleSavePlan = () => {
    if (isEditingExisting && activePlan) {
      updateQuantPracticePlan({
        durationDays: draftDuration,
        dailyQuestionCount: draftDailyCount,
        focusCategories: draftFocus,
      });
      syncPushWithPlan(
        {
          ...activePlan,
          durationDays: draftDuration,
          dailyQuestionCount: draftDailyCount,
          focusCategories: draftFocus,
        },
        false
      );
      setView("hub");
      playSfx("correct");
      return;
    }

    const created = startQuantPracticePlan({
      durationDays: draftDuration,
      dailyQuestionCount: draftDailyCount,
      focusCategories: draftFocus,
      baselineAssessment: diagResult ?? quantPlan.latestAssessment,
    });
    syncPushWithPlan(created, false);
    setView("hub");
    setShowReminderPrompt(true);
    playSfx("correct");
  };

  // ── Actions: Daily Practice Mode ──────────────────────────────────────────
  const handleStartPractice = (isExtra = false) => {
    if (!activePlan) return;
    const items = buildDailyPracticeQuestions({
      plan: activePlan,
      categorySkills: quantPlan.categorySkills,
      missedQueue: quantPlan.missedQueue || [],
      seenIds: seenMathleticsQuestionIds || [],
      today,
    });
    setPracticeItems(items);
    setPracticeIndex(0);
    setPracticeSelected(null);
    setPracticeRevealed(false);
    setPracticeMarkedTricky(false);
    setPracticeAnswers([]);
    setPracticeIsExtra(isExtra);
    setPracticeIsRecovery(false);
    setPracticeSummary(null);
    setElapsedSeconds(0);
    setView("practice");
    playSfx("click");
  };

  const handleStartRecoveryDrill = (missed: MathleticsQuestion[]) => {
    if (missed.length === 0) return;
    const shuffled = [...missed].sort(() => Math.random() - 0.5);
    setPracticeItems(shuffled.map((q) => ({ question: q, bucket: "review" })));
    setPracticeIndex(0);
    setPracticeSelected(null);
    setPracticeRevealed(false);
    setPracticeMarkedTricky(false);
    setPracticeAnswers([]);
    setPracticeIsExtra(true);
    setPracticeIsRecovery(true);
    setPracticeSummary(null);
    setElapsedSeconds(0);
    setView("practice");
    playSfx("click");
  };

  const handlePracticeAnswer = (optionIdx: number) => {
    if (practiceRevealed) return;
    const current = practiceItems[practiceIndex];
    if (!current) return;
    const isCorrect = optionIdx === current.question.answer;
    setPracticeSelected(optionIdx);
    setPracticeRevealed(true);
    setPracticeMarkedTricky(false);
    const existingNote =
      (quantPlan.missedQueue || []).find((m) => m.questionId === current.question.id)?.userNote ||
      "";
    setPracticeNote(existingNote);
    playSfx(isCorrect ? "correct" : "wrong");
  };

  const handlePracticeNext = () => {
    const current = practiceItems[practiceIndex];
    if (!current || practiceSelected === null) return;
    const isCorrect = practiceSelected === current.question.answer;
    const spent = Math.max(1, elapsedSeconds);

    const updatedAnswers: QuantAnswerRecord[] = [
      ...practiceAnswers,
      {
        question: current.question,
        isCorrect,
        timeSpentSeconds: spent,
        markedTricky: practiceMarkedTricky,
        ...(practiceNote.trim() ? { userNote: practiceNote.trim() } : {}),
      },
    ];
    setPracticeAnswers(updatedAnswers);

    if (practiceIndex + 1 < practiceItems.length) {
      setPracticeIndex((i) => i + 1);
      setPracticeSelected(null);
      setPracticeRevealed(false);
      setPracticeMarkedTricky(false);
      setPracticeNote("");
      setElapsedSeconds(0);
      return;
    }

    const res = completeQuantPracticeSession(updatedAnswers, practiceIsExtra);
    const correctCount = updatedAnswers.filter((a) => a.isCorrect).length;
    const missedQuestions = updatedAnswers
      .filter((a) => !a.isCorrect)
      .map((a) => a.question);
    setPracticeSummary({
      correct: correctCount,
      total: updatedAnswers.length,
      xpEarned: res.xpEarned,
      dayNumber: res.dayNumber,
      planJustCompleted: res.planJustCompleted,
      missedQuestions,
      isRecovery: practiceIsRecovery,
    });
    setView("practice_summary");
    setShowReminderPrompt(true);

    // Sync updated day counter + mark practiced today so tonight's reminder skips
    const updatedPlan = useAppStore.getState().quantPlan?.activePlan ?? null;
    syncPushWithPlan(updatedPlan, true);

    if (correctCount >= Math.ceil(updatedAnswers.length * 0.7) || res.planJustCompleted) {
      confetti({ particleCount: 60, spread: 65, origin: { y: 0.65 } });
    }
  };

  // Ordered skills for display (weakest first when a profile exists)
  const skillRows = useMemo(() => {
    return MATHLETICS_CATEGORIES.map((cat) => {
      const skill = quantPlan.categorySkills[cat];
      return {
        category: cat,
        score: skill?.score ?? null,
        tier: skill?.tier ?? null,
        attempted: skill?.attempted ?? 0,
        avgSeconds: skill?.avgSeconds ?? null,
      };
    });
  }, [quantPlan.categorySkills]);

  const hasAnySkillData = skillRows.some((r) => r.score !== null);

  const missedEntries = useMemo(() => {
    return (quantPlan.missedQueue || [])
      .map((item) => ({
        item,
        question: getMathleticsQuestionById(item.questionId),
      }))
      .filter((x): x is { item: typeof x.item; question: MathleticsQuestion } => Boolean(x.question))
      .sort((a, b) => b.item.missedAt.localeCompare(a.item.missedAt));
  }, [quantPlan.missedQueue]);

  const groupedNotebook = useMemo(() => {
    const groups = new Map<string, typeof missedEntries>();
    for (const entry of missedEntries) {
      let label: string;
      if (notebookGroupBy === "topic") {
        label = shortCategoryName(entry.question.category);
      } else {
        const diffDays = daysBetween(entry.item.missedAt, today);
        label = diffDays <= 0 ? "Today" : diffDays <= 7 ? "This Week" : "Earlier";
      }
      const list = groups.get(label) || [];
      list.push(entry);
      groups.set(label, list);
    }

    if (notebookGroupBy === "period") {
      const order = ["Today", "This Week", "Earlier"];
      return order
        .filter((k) => groups.has(k))
        .map((label) => ({ label, entries: groups.get(label)! }));
    }
    return Array.from(groups.entries())
      .sort((a, b) => b[1].length - a[1].length)
      .map(([label, entries]) => ({ label, entries }));
  }, [missedEntries, notebookGroupBy, today]);

  // ═══════════════════════════════════════════════════════════════════════════
  // RENDER: DIAGNOSTIC (12-Question Adaptive Level Check)
  // ═══════════════════════════════════════════════════════════════════════════
  if (view === "diagnostic") {
    const q = diagQuestions[diagIndex];
    const totalSteps = 12;
    const isRound2 = diagIndex >= 6;

    return (
      <div className="max-w-2xl mx-auto space-y-5">
        {/* Header Bar */}
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: "var(--olive-text)" }}>
              {diagIsRecheck ? "Level Re-Check" : "Math Level Check"} ·{" "}
              {isRound2 ? "Part 2: Adapting to your level" : "Part 1: Baseline"}
            </p>
            <p className="text-sm font-semibold mt-0.5" style={{ color: "var(--text)" }}>
              Question {diagIndex + 1} of {totalSteps}
            </p>
          </div>
          <div className="flex items-center gap-3">
            <span
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-mono border"
              style={{ borderColor: "var(--border-dim)", color: "var(--text-dim)" }}
              title="Untimed check — pace is tracked softly"
            >
              <Clock className="w-3.5 h-3.5" />
              {elapsedSeconds}s
            </span>
            <button
              onClick={() => setView("hub")}
              className="text-xs font-medium hover:underline cursor-pointer"
              style={{ color: "var(--text-dim)" }}
            >
              Exit
            </button>
          </div>
        </div>

        {/* Progress Bar */}
        <div className="h-1.5 w-full rounded-full overflow-hidden" style={{ background: "var(--border-dim)" }}>
          <div
            className="h-full rounded-full transition-all duration-300"
            style={{
              width: `${((diagIndex + (diagRevealed ? 1 : 0)) / totalSteps) * 100}%`,
              background: "var(--olive)",
            }}
          />
        </div>

        {/* Question Card */}
        {q && (
          <motion.div
            key={q.id}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className="rounded-2xl border p-6 surface space-y-5"
            style={{ borderColor: "var(--border-dim)" }}
          >
            <div className="flex items-center justify-between gap-2">
              <span
                className="text-[11px] font-semibold px-2.5 py-1 rounded-full"
                style={{ background: "rgba(68, 78, 44, 0.12)", color: "var(--olive-text)" }}
              >
                {shortCategoryName(q.category)}
              </span>
              <span className="text-[11px] font-medium capitalize" style={{ color: "var(--text-dim)" }}>
                Untimed
              </span>
            </div>

            <div className="text-lg sm:text-xl font-medium leading-relaxed" style={{ color: "var(--text)" }}>
              <MathView>{q.question}</MathView>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {q.options.map((opt, idx) => {
                const isSelected = diagSelected === idx;
                const isCorrectOpt = idx === q.answer;
                let borderColor = "var(--border-dim)";
                let bg = "var(--bg-input)";

                if (diagRevealed) {
                  if (isCorrectOpt) {
                    borderColor = "var(--olive)";
                    bg = "rgba(68, 78, 44, 0.14)";
                  } else if (isSelected) {
                    borderColor = "var(--red)";
                    bg = "rgba(181, 58, 58, 0.12)";
                  }
                }

                return (
                  <button
                    key={idx}
                    disabled={diagRevealed}
                    onClick={() => handleDiagAnswer(idx)}
                    className="text-left p-4 rounded-xl border transition-all cursor-pointer disabled:cursor-default flex items-center justify-between gap-2"
                    style={{ borderColor, background: bg, color: "var(--text)" }}
                  >
                    <span className="text-sm sm:text-base font-medium">
                      <MathView>{opt}</MathView>
                    </span>
                    {diagRevealed && isCorrectOpt && (
                      <CheckCircle2 className="w-4 h-4 shrink-0" style={{ color: "var(--olive)" }} />
                    )}
                    {diagRevealed && isSelected && !isCorrectOpt && (
                      <XCircle className="w-4 h-4 shrink-0" style={{ color: "var(--red)" }} />
                    )}
                  </button>
                );
              })}
            </div>

            <AnimatePresence>
              {diagRevealed && (
                <motion.div
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="pt-4 border-t space-y-4"
                  style={{ borderColor: "var(--border-dim)" }}
                >
                  <div className="text-sm leading-relaxed" style={{ color: "var(--text-dim)" }}>
                    <span className="font-semibold" style={{ color: "var(--text)" }}>
                      Shortcut:{" "}
                    </span>
                    <MathView>{q.explanation}</MathView>
                  </div>
                  <div className="flex justify-end">
                    <button
                      onClick={handleDiagNext}
                      className="px-5 py-2.5 rounded-xl text-sm font-semibold text-white transition-opacity hover:opacity-90 cursor-pointer"
                      style={{ backgroundColor: "var(--terra)" }}
                    >
                      {diagIndex + 1 === totalSteps ? "See My Math Profile" : "Next Question"}
                    </button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        )}
      </div>
    );
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // RENDER: DIAGNOSTIC RESULT (Profile + Before/After + Quick Plan Launch)
  // ═══════════════════════════════════════════════════════════════════════════
  if (view === "diagnostic_result" && diagResult) {
    const recommended = recommendFocusCategories(diagResult.categories, 3);

    return (
      <div className="max-w-2xl mx-auto space-y-6">
        <div
          className="rounded-2xl border p-6 surface space-y-5"
          style={{ borderColor: "var(--border-dim)" }}
        >
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: "var(--olive-text)" }}>
                {diagIsRecheck ? "Level Re-Check Complete" : "Your Math Profile"}
              </p>
              <h2 className="font-space text-2xl sm:text-3xl font-bold mt-1" style={{ color: "var(--text)" }}>
                {diagResult.levelLabel} Level
              </h2>
              <p className="text-sm mt-1" style={{ color: "var(--text-dim)" }}>
                Overall readiness score: <strong style={{ color: "var(--text)" }}>{diagResult.overallScore}/100</strong>
                {diagIsRecheck && diagBaselineBeforeRecheck && (
                  <span className="ml-2 font-semibold" style={{ color: "var(--olive-text)" }}>
                    ({diagResult.overallScore - diagBaselineBeforeRecheck.overallScore >= 0 ? "+" : ""}
                    {diagResult.overallScore - diagBaselineBeforeRecheck.overallScore} pts since baseline)
                  </span>
                )}
              </p>
            </div>
            <span
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold"
              style={{ background: "rgba(166, 124, 30, 0.14)", color: "var(--gold)" }}
            >
              <Award className="w-3.5 h-3.5" />
              +60 XP
            </span>
          </div>

          <div className="space-y-3 pt-2">
            {MATHLETICS_CATEGORIES.map((cat) => {
              const skill = diagResult.categories[cat];
              const prev = diagBaselineBeforeRecheck?.categories?.[cat];
              const delta = prev ? skill.score - prev.score : null;
              const badge = tierBadgeStyle(skill.tier);

              return (
                <div key={cat} className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-semibold" style={{ color: "var(--text)" }}>
                      {shortCategoryName(cat)}
                    </span>
                    <div className="flex items-center gap-2">
                      {delta !== null && (
                        <span
                          className="font-mono font-semibold"
                          style={{ color: delta >= 0 ? "var(--olive-text)" : "var(--red)" }}
                        >
                          {delta >= 0 ? `+${delta}` : delta}
                        </span>
                      )}
                      <span
                        className="px-2 py-0.5 rounded-full text-[11px] font-semibold"
                        style={{ background: badge.bg, color: badge.color }}
                      >
                        {tierLabel(skill.tier)}
                      </span>
                    </div>
                  </div>
                  <div className="h-2 w-full rounded-full overflow-hidden" style={{ background: "var(--border-dim)" }}>
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{
                        width: `${skill.score}%`,
                        background: skill.tier === "foundation" ? "var(--red)" : "var(--olive)",
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Next Step: Configure & Start Plan */}
        <div
          className="rounded-2xl border p-6 surface space-y-4"
          style={{ borderColor: "var(--border-dim)" }}
        >
          <div>
            <h3 className="font-space text-lg font-bold" style={{ color: "var(--text)" }}>
              {diagIsRecheck ? "Start Your Next Daily Quant Plan" : "Fix Your Weakest Areas Daily"}
            </h3>
            <p className="text-sm mt-1" style={{ color: "var(--text-dim)" }}>
              We pre-selected your top focus areas:{" "}
              <strong style={{ color: "var(--text)" }}>
                {recommended.map(shortCategoryName).join(", ")}
              </strong>
              . Each daily quiz mixes 60% focus areas, 25% missed-question review, and 15% confidence builders.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              onClick={() => {
                setDraftFocus(recommended);
                setIsEditingExisting(false);
                setView("setup");
              }}
              className="px-5 py-2.5 rounded-xl text-sm font-semibold text-white transition-opacity hover:opacity-90 cursor-pointer"
              style={{ backgroundColor: "var(--terra)" }}
            >
              Set Up Daily Plan
            </button>
            <button
              onClick={() => setView("hub")}
              className="px-4 py-2.5 rounded-xl text-sm font-semibold border transition-colors hover:bg-[var(--bg-input)] cursor-pointer"
              style={{ borderColor: "var(--border)", color: "var(--text)" }}
            >
              Back to Overview
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // RENDER: PLAN SETUP / EDIT
  // ═══════════════════════════════════════════════════════════════════════════
  if (view === "setup") {
    const recommendedSet = new Set(
      hasAnySkillData ? recommendFocusCategories(quantPlan.categorySkills, 3) : []
    );

    return (
      <div className="max-w-2xl mx-auto">
        <div
          className="rounded-2xl border p-6 surface space-y-6"
          style={{ borderColor: "var(--border-dim)" }}
        >
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: "var(--olive-text)" }}>
                {isEditingExisting ? "Edit Daily Quant" : "Daily Quant Setup"}
              </p>
              <h2 className="font-space text-2xl font-bold mt-0.5" style={{ color: "var(--text)" }}>
                Build Your Daily Quant Plan
              </h2>
            </div>
            <button
              onClick={() => setView("hub")}
              className="text-xs font-medium hover:underline cursor-pointer"
              style={{ color: "var(--text-dim)" }}
            >
              Cancel
            </button>
          </div>

          {/* Duration */}
          <div className="space-y-2">
            <label className="text-xs font-semibold uppercase tracking-wider" style={{ color: "var(--olive-text)" }}>
              Challenge Length
            </label>
            <div className="grid grid-cols-3 gap-2.5">
              {([7, 14, 30] as const).map((days) => {
                const active = draftDuration === days;
                return (
                  <button
                    key={days}
                    type="button"
                    onClick={() => setDraftDuration(days)}
                    className="py-3 px-3 rounded-xl border text-center transition-all cursor-pointer"
                    style={{
                      borderColor: active ? "var(--olive)" : "var(--border-dim)",
                      background: active ? "rgba(68, 78, 44, 0.14)" : "var(--bg-input)",
                      color: "var(--text)",
                    }}
                  >
                    <div className="text-sm font-bold">{days} Days</div>
                    <div className="text-[11px]" style={{ color: "var(--text-dim)" }}>
                      {days === 7 ? "Quick sprint" : days === 14 ? "Recommended" : "Deep habit"}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Daily Questions */}
          <div className="space-y-2">
            <label className="text-xs font-semibold uppercase tracking-wider" style={{ color: "var(--olive-text)" }}>
              Daily Quiz Size
            </label>
            <div className="grid grid-cols-3 gap-2.5">
              {([5, 7, 10] as const).map((count) => {
                const active = draftDailyCount === count;
                return (
                  <button
                    key={count}
                    type="button"
                    onClick={() => setDraftDailyCount(count)}
                    className="py-3 px-3 rounded-xl border text-center transition-all cursor-pointer"
                    style={{
                      borderColor: active ? "var(--olive)" : "var(--border-dim)",
                      background: active ? "rgba(68, 78, 44, 0.14)" : "var(--bg-input)",
                      color: "var(--text)",
                    }}
                  >
                    <div className="text-sm font-bold">{count} Questions</div>
                    <div className="text-[11px]" style={{ color: "var(--text-dim)" }}>
                      {count === 5 ? "~2 min/day" : count === 7 ? "~3 min/day" : "~5 min/day"}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Focus Categories */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold uppercase tracking-wider" style={{ color: "var(--olive-text)" }}>
                Focus Areas ({draftFocus.length} selected)
              </label>
              <span className="text-[11px]" style={{ color: "var(--text-dim)" }}>
                Pick at least 1
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {MATHLETICS_CATEGORIES.map((cat) => {
                const selected = draftFocus.includes(cat);
                const isRec = recommendedSet.has(cat);
                const skill = quantPlan.categorySkills[cat];

                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => toggleDraftCategory(cat)}
                    className="p-3.5 rounded-xl border text-left transition-all cursor-pointer flex items-center justify-between gap-2"
                    style={{
                      borderColor: selected ? "var(--olive)" : "var(--border-dim)",
                      background: selected ? "rgba(68, 78, 44, 0.14)" : "var(--bg-input)",
                    }}
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-semibold truncate" style={{ color: "var(--text)" }}>
                        {shortCategoryName(cat)}
                      </div>
                      <div className="text-[11px] flex items-center gap-1.5 mt-0.5" style={{ color: "var(--text-dim)" }}>
                        {skill ? <span>{tierLabel(skill.tier)}</span> : <span>All levels</span>}
                        {isRec && (
                          <span className="font-semibold" style={{ color: "var(--olive-text)" }}>
                            · Suggested
                          </span>
                        )}
                      </div>
                    </div>
                    <div
                      className="w-5 h-5 rounded-md border flex items-center justify-center shrink-0"
                      style={{
                        borderColor: selected ? "var(--olive)" : "var(--border)",
                        background: selected ? "var(--olive)" : "transparent",
                      }}
                    >
                      {selected && <Check className="w-3.5 h-3.5 text-white" />}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t" style={{ borderColor: "var(--border-dim)" }}>
            <p className="text-xs" style={{ color: "var(--text-dim)" }}>
              Speed Sprints &amp; Leagues stay open anytime as side quests.
            </p>
            <button
              onClick={handleSavePlan}
              className="px-6 py-2.5 rounded-xl text-sm font-semibold text-white transition-opacity hover:opacity-90 cursor-pointer"
              style={{ backgroundColor: "var(--terra)" }}
            >
              {isEditingExisting ? "Save Plan" : "Start Daily Quant"}
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // RENDER: DAILY PRACTICE MODE (Untimed, Shortcut-First, Spaced Review)
  // ═══════════════════════════════════════════════════════════════════════════
  if (view === "practice") {
    const current = practiceItems[practiceIndex];
    const total = practiceItems.length;

    return (
      <div className="max-w-2xl mx-auto space-y-5">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: "var(--olive-text)" }}>
              {practiceIsRecovery
                ? "Recovery Drill · Fix Today's Misses"
                : practiceIsExtra
                ? "Extra Practice"
                : `Day ${Math.min((activePlan?.completedDates.length ?? 0) + (completedToday ? 0 : 1), activePlan?.durationDays ?? 14)} of ${activePlan?.durationDays ?? 14}`}
            </p>
            <p className="text-sm font-semibold mt-0.5" style={{ color: "var(--text)" }}>
              Question {practiceIndex + 1} of {total}
            </p>
          </div>
          <div className="flex items-center gap-3">
            <span
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-mono border"
              style={{ borderColor: "var(--border-dim)", color: "var(--text-dim)" }}
            >
              <Clock className="w-3.5 h-3.5" />
              {elapsedSeconds}s
            </span>
            <button
              onClick={() => setView("hub")}
              className="text-xs font-medium hover:underline cursor-pointer"
              style={{ color: "var(--text-dim)" }}
            >
              Exit
            </button>
          </div>
        </div>

        <div className="h-1.5 w-full rounded-full overflow-hidden" style={{ background: "var(--border-dim)" }}>
          <div
            className="h-full rounded-full transition-all duration-300"
            style={{
              width: `${((practiceIndex + (practiceRevealed ? 1 : 0)) / Math.max(1, total)) * 100}%`,
              background: "var(--olive)",
            }}
          />
        </div>

        {current && (
          <motion.div
            key={current.question.id}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className="rounded-2xl border p-6 surface space-y-5"
            style={{ borderColor: "var(--border-dim)" }}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span
                  className="text-[11px] font-semibold px-2.5 py-1 rounded-full"
                  style={{ background: "rgba(68, 78, 44, 0.12)", color: "var(--olive-text)" }}
                >
                  {shortCategoryName(current.question.category)}
                </span>
                <span
                  className="text-[11px] font-medium px-2 py-0.5 rounded-full border"
                  style={{ borderColor: "var(--border-dim)", color: "var(--text-dim)" }}
                >
                  {current.bucket === "review"
                    ? "Missed Review"
                    : current.bucket === "strength"
                    ? "Keep Sharp"
                    : "Focus Area"}
                </span>
              </div>
              <span className="text-[11px] capitalize font-medium" style={{ color: "var(--text-dim)" }}>
                {current.question.difficulty}
              </span>
            </div>

            <div className="text-lg sm:text-xl font-medium leading-relaxed" style={{ color: "var(--text)" }}>
              <MathView>{current.question.question}</MathView>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {current.question.options.map((opt, idx) => {
                const isSelected = practiceSelected === idx;
                const isCorrectOpt = idx === current.question.answer;
                let borderColor = "var(--border-dim)";
                let bg = "var(--bg-input)";

                if (practiceRevealed) {
                  if (isCorrectOpt) {
                    borderColor = "var(--olive)";
                    bg = "rgba(68, 78, 44, 0.14)";
                  } else if (isSelected) {
                    borderColor = "var(--red)";
                    bg = "rgba(181, 58, 58, 0.12)";
                  }
                }

                return (
                  <button
                    key={idx}
                    disabled={practiceRevealed}
                    onClick={() => handlePracticeAnswer(idx)}
                    className="text-left p-4 rounded-xl border transition-all cursor-pointer disabled:cursor-default flex items-center justify-between gap-2"
                    style={{ borderColor, background: bg, color: "var(--text)" }}
                  >
                    <span className="text-sm sm:text-base font-medium">
                      <MathView>{opt}</MathView>
                    </span>
                    {practiceRevealed && isCorrectOpt && (
                      <CheckCircle2 className="w-4 h-4 shrink-0" style={{ color: "var(--olive)" }} />
                    )}
                    {practiceRevealed && isSelected && !isCorrectOpt && (
                      <XCircle className="w-4 h-4 shrink-0" style={{ color: "var(--red)" }} />
                    )}
                  </button>
                );
              })}
            </div>

            <AnimatePresence>
              {practiceRevealed && (
                <motion.div
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="pt-4 border-t space-y-4"
                  style={{ borderColor: "var(--border-dim)" }}
                >
                  <div
                    className="p-4 rounded-xl border text-sm leading-relaxed"
                    style={{
                      borderColor: "var(--border-dim)",
                      background: "var(--bg-input)",
                      color: "var(--text-dim)",
                    }}
                  >
                    <div className="font-semibold mb-1" style={{ color: "var(--text)" }}>
                      How to see it fast
                    </div>
                    <MathView>{current.question.explanation}</MathView>
                  </div>

                  {/* Personal Feynman Note (saves directly to Review Notebook) */}
                  <div className="space-y-1.5">
                    <label
                      htmlFor="quant-practice-note"
                      className="text-[11px] font-semibold inline-flex items-center gap-1.5"
                      style={{ color: "var(--olive-text)" }}
                    >
                      <PenLine className="w-3 h-3" />
                      Your own note (optional — saves to Review Notebook)
                    </label>
                    <input
                      id="quant-practice-note"
                      type="text"
                      value={practiceNote}
                      onChange={(e) => setPracticeNote(e.target.value)}
                      placeholder="Write the rule in your own words (e.g. 'For 15%, take 10% + half')..."
                      maxLength={220}
                      className="w-full px-3.5 py-2 rounded-xl border text-xs outline-none transition-colors focus:border-[var(--olive)]"
                      style={{
                        borderColor: "var(--border-dim)",
                        background: "var(--bg-input)",
                        color: "var(--text)",
                      }}
                    />
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => setPracticeMarkedTricky((v) => !v)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-semibold transition-colors cursor-pointer"
                      style={{
                        borderColor: practiceMarkedTricky ? "var(--olive)" : "var(--border-dim)",
                        background: practiceMarkedTricky ? "rgba(68, 78, 44, 0.14)" : "transparent",
                        color: practiceMarkedTricky ? "var(--olive-text)" : "var(--text-dim)",
                      }}
                    >
                      <Bookmark className="w-3.5 h-3.5" />
                      {practiceMarkedTricky ? "Saved for review" : "Still tricky (review again)"}
                    </button>

                    <button
                      onClick={handlePracticeNext}
                      className="px-5 py-2.5 rounded-xl text-sm font-semibold text-white transition-opacity hover:opacity-90 cursor-pointer"
                      style={{ backgroundColor: "var(--terra)" }}
                    >
                      {practiceIndex + 1 === total ? "Finish Practice" : "Next Question"}
                    </button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        )}
      </div>
    );
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // RENDER: PRACTICE SUMMARY (Tailored Recovery & Shortcut Review)
  // ═══════════════════════════════════════════════════════════════════════════
  if (view === "practice_summary" && practiceSummary) {
    const pct = Math.round((practiceSummary.correct / Math.max(1, practiceSummary.total)) * 100);
    const missed = practiceSummary.missedQuestions;
    const isLowScore = pct < 40;
    const isMidScore = pct >= 40 && pct < 70;

    // Group missed questions by category so the learner sees the exact pattern
    const missedByCat = Array.from(
      missed.reduce((acc, q) => {
        acc.set(q.category, (acc.get(q.category) ?? 0) + 1);
        return acc;
      }, new Map<MathleticsCategory, number>())
    ).sort((a, b) => b[1] - a[1]);

    const topMissedCat = missedByCat[0]?.[0];

    const feedbackLine = practiceSummary.isRecovery
      ? pct === 100
        ? "Every missed question locked in. That is how shortcuts stick."
        : `You recovered ${practiceSummary.correct} of ${practiceSummary.total}. The remaining ${missed.length} stay in your Review Notebook.`
      : isLowScore
      ? `Tough set — that's completely fine. Let's review the shortcuts below and retry ${missed.length === 1 ? "the miss" : `these ${missed.length} misses`} while they're fresh.`
      : isMidScore
      ? `Good groundwork — ${missed.length} ${missed.length === 1 ? "pattern" : "patterns"} tripped you up today. A quick retry will lock them in.`
      : pct < 100
      ? `Strong session — just ${missed.length} ${missed.length === 1 ? "question" : "questions"} left to sharpen.`
      : "Clean sweep — you nailed every pattern in today's set.";

    return (
      <div className="max-w-2xl mx-auto space-y-5">
        <div
          className="rounded-2xl border p-6 surface text-center space-y-4"
          style={{ borderColor: "var(--border-dim)" }}
        >
          <p className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: "var(--olive-text)" }}>
            {practiceSummary.isRecovery
              ? "Recovery Drill Complete"
              : practiceSummary.planJustCompleted
              ? "Daily Quant Plan Complete"
              : practiceIsExtra
              ? "Extra Practice Complete"
              : `Day ${practiceSummary.dayNumber} of ${activePlan?.durationDays ?? 14} Logged`}
          </p>

          <h2 className="font-space text-3xl font-bold" style={{ color: "var(--text)" }}>
            {practiceSummary.correct} / {practiceSummary.total} Correct ({pct}%)
          </h2>

          <p className="text-sm max-w-md mx-auto leading-relaxed" style={{ color: "var(--text-dim)" }}>
            {feedbackLine}
          </p>

          {isLowScore && topMissedCat && !practiceSummary.isRecovery && (
            <div
              className="text-xs px-4 py-2.5 rounded-xl border max-w-md mx-auto text-left leading-relaxed"
              style={{
                borderColor: "rgba(68, 78, 44, 0.3)",
                background: "rgba(68, 78, 44, 0.08)",
                color: "var(--text)",
              }}
            >
              <strong style={{ color: "var(--olive-text)" }}>Auto-adjusted:</strong>{" "}
              Tomorrow&apos;s quiz will step down to foundation-level questions in{" "}
              <strong>{shortCategoryName(topMissedCat)}</strong> so you can build momentum.
            </div>
          )}

          <div
            className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-semibold"
            style={{ background: "rgba(166, 124, 30, 0.14)", color: "var(--gold)" }}
          >
            <Award className="w-4 h-4" />
            +{practiceSummary.xpEarned} XP · Streak Updated
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            {missed.length > 0 && !practiceSummary.planJustCompleted ? (
              <button
                onClick={() => handleStartRecoveryDrill(missed)}
                className="px-5 py-2.5 rounded-xl text-sm font-semibold text-white transition-opacity hover:opacity-90 cursor-pointer"
                style={{ backgroundColor: "var(--terra)" }}
              >
                Retry Today&apos;s {missed.length} {missed.length === 1 ? "Miss" : "Misses"}
              </button>
            ) : practiceSummary.planJustCompleted ? (
              <button
                onClick={() => handleStartDiagnostic(true)}
                className="px-5 py-2.5 rounded-xl text-sm font-semibold text-white transition-opacity hover:opacity-90 cursor-pointer"
                style={{ backgroundColor: "var(--terra)" }}
              >
                Take Level Re-Check
              </button>
            ) : (
              <button
                onClick={() => setView("hub")}
                className="px-5 py-2.5 rounded-xl text-sm font-semibold text-white transition-opacity hover:opacity-90 cursor-pointer"
                style={{ backgroundColor: "var(--terra)" }}
              >
                Back to Plan
              </button>
            )}

            {missed.length > 0 && !practiceSummary.planJustCompleted && (
              <button
                onClick={() => setView("hub")}
                className="px-4 py-2.5 rounded-xl text-sm font-semibold border transition-colors hover:bg-[var(--bg-input)] cursor-pointer"
                style={{ borderColor: "var(--border)", color: "var(--text)" }}
              >
                Back to Plan
              </button>
            )}

            {pct >= 50 && (
              <button
                onClick={onSwitchToArena}
                className="px-4 py-2.5 rounded-xl text-sm font-semibold border transition-colors hover:bg-[var(--bg-input)] cursor-pointer"
                style={{ borderColor: "var(--border)", color: "var(--text)" }}
              >
                Play Speed Sprint
              </button>
            )}
          </div>
        </div>

        {/* Missed Questions & Shortcut Takeaways */}
        {missed.length > 0 && (
          <div
            className="rounded-2xl border p-5 surface space-y-4"
            style={{ borderColor: "var(--border-dim)" }}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-space text-base font-bold" style={{ color: "var(--text)" }}>
                  What tripped you up today
                </h3>
                <p className="text-xs mt-0.5" style={{ color: "var(--text-dim)" }}>
                  Read the shortcuts once, then tap Retry above to lock them in.
                </p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {missedByCat.map(([cat, count]) => (
                  <span
                    key={cat}
                    className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold"
                    style={{ background: "rgba(181, 58, 58, 0.1)", color: "var(--red)" }}
                  >
                    {shortCategoryName(cat)} ({count})
                  </span>
                ))}
              </div>
            </div>

            <div className="space-y-3">
              {missed.map((q) => (
                <div
                  key={q.id}
                  className="p-4 rounded-xl border space-y-2"
                  style={{ borderColor: "var(--border-dim)", background: "var(--bg-input)" }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold" style={{ color: "var(--olive-text)" }}>
                      {shortCategoryName(q.category)}
                    </span>
                    <span className="text-[11px] capitalize" style={{ color: "var(--text-dim)" }}>
                      {q.difficulty}
                    </span>
                  </div>
                  <div className="text-sm font-medium" style={{ color: "var(--text)" }}>
                    <MathView>{q.question}</MathView>
                  </div>
                  <div className="text-xs leading-relaxed" style={{ color: "var(--text-dim)" }}>
                    <strong style={{ color: "var(--text)" }}>
                      Answer: <MathView>{q.options[q.answer]}</MathView> —{" "}
                    </strong>
                    <MathView>{q.explanation}</MathView>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {showReminderPrompt && (
          <ReminderOptInCard
            userId={profile.id}
            streak={streak.current}
            categories={mergeQuantTokenIntoCategories(settings.enabledCategories, activePlan)}
            context="quant_plan"
          />
        )}
      </div>
    );
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // RENDER: MAIN HUB VIEW
  // ═══════════════════════════════════════════════════════════════════════════
  return (
    <div className="max-w-3xl mx-auto space-y-6">
      {/* 1. Active Plan Card OR Onboarding Hero */}
      {activePlan ? (
        <div
          className="rounded-2xl border p-6 surface space-y-5"
          style={{ borderColor: "var(--border-dim)" }}
        >
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <span
                  className="text-[11px] font-semibold uppercase tracking-wider px-2.5 py-0.5 rounded-full"
                  style={{ background: "rgba(68, 78, 44, 0.14)", color: "var(--olive-text)" }}
                >
                  {planFinishedDays
                    ? "Plan Finished"
                    : `Day ${Math.min(daysCompleted + (completedToday ? 0 : 1), activePlan.durationDays)} of ${activePlan.durationDays}`}
                </span>
                <span className="text-xs font-medium" style={{ color: "var(--text-dim)" }}>
                  {activePlan.dailyQuestionCount} questions/day · Untimed
                </span>
              </div>
              <h2 className="font-space text-2xl font-bold mt-2" style={{ color: "var(--text)" }}>
                {planFinishedDays
                  ? "Ready for your Level Re-Check"
                  : completedToday
                  ? "Today's practice is done"
                  : "Today's Quant Practice"}
              </h2>
              <p className="text-sm mt-1" style={{ color: "var(--text-dim)" }}>
                Focus:{" "}
                <span className="font-medium" style={{ color: "var(--text)" }}>
                  {activePlan.focusCategories.map(shortCategoryName).join(" · ")}
                </span>
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => handleOpenSetup(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-semibold transition-colors hover:bg-[var(--bg-input)] cursor-pointer"
                style={{ borderColor: "var(--border-dim)", color: "var(--text-dim)" }}
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                Edit Plan
              </button>
              <button
                onClick={() => handleStartDiagnostic(planFinishedDays)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-semibold transition-colors hover:bg-[var(--bg-input)] cursor-pointer"
                style={{ borderColor: "var(--border-dim)", color: "var(--text-dim)" }}
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Re-Check
              </button>
            </div>
          </div>

          {/* Progress Bar */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span style={{ color: "var(--text-dim)" }}>
                {daysCompleted} of {activePlan.durationDays} days completed
              </span>
              <span className="font-mono font-semibold" style={{ color: "var(--olive-text)" }}>
                {Math.min(100, Math.round((daysCompleted / activePlan.durationDays) * 100))}%
              </span>
            </div>
            <div className="h-2 w-full rounded-full overflow-hidden" style={{ background: "var(--border-dim)" }}>
              <div
                className="h-full rounded-full transition-all duration-500"
                style={{
                  width: `${Math.min(100, (daysCompleted / activePlan.durationDays) * 100)}%`,
                  background: "var(--olive)",
                }}
              />
            </div>
          </div>

          {/* Primary Actions */}
          <div className="flex flex-wrap items-center gap-3 pt-1">
            {planFinishedDays && !activePlan.recheckAssessment ? (
              <button
                onClick={() => handleStartDiagnostic(true)}
                className="px-5 py-2.5 rounded-xl text-sm font-semibold text-white transition-opacity hover:opacity-90 cursor-pointer"
                style={{ backgroundColor: "var(--terra)" }}
              >
                Take Level Re-Check
              </button>
            ) : !completedToday && !planFinishedDays ? (
              <button
                onClick={() => handleStartPractice(false)}
                className="px-5 py-2.5 rounded-xl text-sm font-semibold text-white transition-opacity hover:opacity-90 cursor-pointer"
                style={{ backgroundColor: "var(--terra)" }}
              >
                Start Today&apos;s Practice
              </button>
            ) : (
              <button
                onClick={() => handleStartPractice(true)}
                className="px-5 py-2.5 rounded-xl text-sm font-semibold text-white transition-opacity hover:opacity-90 cursor-pointer"
                style={{ backgroundColor: "var(--terra)" }}
              >
                Extra Practice
              </button>
            )}

            <button
              onClick={onSwitchToArena}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-sm font-semibold border transition-colors hover:bg-[var(--bg-input)] cursor-pointer"
              style={{ borderColor: "var(--border)", color: "var(--text)" }}
            >
              <Timer className="w-4 h-4" />
              Play Speed Sprint
            </button>

            {planFinishedDays && (
              <button
                onClick={() => handleOpenSetup(false)}
                className="px-4 py-2.5 rounded-xl text-sm font-semibold border transition-colors hover:bg-[var(--bg-input)] cursor-pointer"
                style={{ borderColor: "var(--border)", color: "var(--text)" }}
              >
                Start New Plan
              </button>
            )}
          </div>
        </div>
      ) : (
        <div
          className="rounded-2xl border p-6 sm:p-7 surface space-y-5"
          style={{ borderColor: "var(--border-dim)" }}
        >
          <div className="space-y-2">
            <span
              className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider px-2.5 py-0.5 rounded-full"
              style={{ background: "rgba(68, 78, 44, 0.14)", color: "var(--olive-text)" }}
            >
              <Target className="w-3.5 h-3.5" />
              Daily Quant
            </span>
            <h2 className="font-space text-2xl sm:text-3xl font-bold" style={{ color: "var(--text)" }}>
              Know your math level. Sharpen it in 3 minutes a day.
            </h2>
            <p className="text-sm leading-relaxed max-w-xl" style={{ color: "var(--text-dim)" }}>
              Take a quick 12-question adaptive check (~3 minutes, untimed) to map your level across all 6 math areas. Then run a focused 7, 14, or 30-day Daily Quant plan — with timed Speed Sprints and friend Leagues ready whenever you want a side quest.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              onClick={() => handleStartDiagnostic(false)}
              className="px-5 py-2.5 rounded-xl text-sm font-semibold text-white transition-opacity hover:opacity-90 cursor-pointer"
              style={{ backgroundColor: "var(--terra)" }}
            >
              Take 12-Question Level Check
            </button>

            {canInferFromHistory && (
              <button
                onClick={handleInferFromHistory}
                className="px-4 py-2.5 rounded-xl text-sm font-semibold border transition-colors hover:bg-[var(--bg-input)] cursor-pointer"
                style={{ borderColor: "var(--border)", color: "var(--text)" }}
              >
                Use My Past Rounds
              </button>
            )}

            <button
              onClick={() => handleOpenSetup(false)}
              className="px-4 py-2.5 rounded-xl text-sm font-semibold transition-colors hover:underline cursor-pointer"
              style={{ color: "var(--olive-text)" }}
            >
              Pick Focus Areas Manually
            </button>
          </div>
        </div>
      )}

      {/* 2. Before vs After Growth Card (if re-check completed) */}
      {activePlan?.baselineAssessment && activePlan?.recheckAssessment && (
        <div
          className="rounded-2xl border p-5 surface space-y-3"
          style={{ borderColor: "var(--olive)" }}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <TrendingUp className="w-4 h-4" style={{ color: "var(--olive)" }} />
              <h3 className="font-space text-base font-bold" style={{ color: "var(--text)" }}>
                Before vs. After Progress
              </h3>
            </div>
            <span className="text-xs font-semibold" style={{ color: "var(--olive-text)" }}>
              {activePlan.baselineAssessment.overallScore} → {activePlan.recheckAssessment.overallScore}/100
            </span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            {MATHLETICS_CATEGORIES.map((cat) => {
              const before = activePlan.baselineAssessment!.categories[cat]?.score ?? 0;
              const after = activePlan.recheckAssessment!.categories[cat]?.score ?? 0;
              const diff = after - before;
              return (
                <div
                  key={cat}
                  className="p-3 rounded-xl border"
                  style={{ borderColor: "var(--border-dim)", background: "var(--bg-input)" }}
                >
                  <div className="text-xs font-semibold truncate" style={{ color: "var(--text)" }}>
                    {shortCategoryName(cat)}
                  </div>
                  <div className="text-xs mt-1 flex items-center justify-between">
                    <span style={{ color: "var(--text-dim)" }}>
                      {before} → {after}
                    </span>
                    <span
                      className="font-mono font-semibold"
                      style={{ color: diff >= 0 ? "var(--olive-text)" : "var(--red)" }}
                    >
                      {diff >= 0 ? `+${diff}` : diff}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 3. Math Profile (6-Category Mastery Breakdown) */}
      {hasAnySkillData && (
        <div
          className="rounded-2xl border p-6 surface space-y-4"
          style={{ borderColor: "var(--border-dim)" }}
        >
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="font-space text-lg font-bold" style={{ color: "var(--text)" }}>
                Your Math Profile
              </h3>
              <p className="text-xs mt-0.5" style={{ color: "var(--text-dim)" }}>
                Updates automatically after every Daily Quant and Speed Sprint round.
              </p>
            </div>
            {quantPlan.latestAssessment && (
              <span
                className="px-2.5 py-1 rounded-full text-xs font-semibold"
                style={{ background: "rgba(68, 78, 44, 0.14)", color: "var(--olive-text)" }}
              >
                {quantPlan.latestAssessment.levelLabel}
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {skillRows.map((row) => {
              const score = row.score ?? 50;
              const tier = row.tier ?? "building";
              const badge = tierBadgeStyle(tier);

              return (
                <div key={row.category} className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-semibold truncate" style={{ color: "var(--text)" }}>
                      {shortCategoryName(row.category)}
                    </span>
                    <span
                      className="px-2 py-0.5 rounded-full text-[11px] font-semibold shrink-0"
                      style={{ background: badge.bg, color: badge.color }}
                    >
                      {row.score === null ? "Not tested" : tierLabel(tier)}
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full overflow-hidden" style={{ background: "var(--border-dim)" }}>
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{
                        width: `${row.score === null ? 0 : score}%`,
                        background: tier === "foundation" ? "var(--red)" : "var(--olive)",
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 4. Review Notebook (Grouped by Period or Topic, with Personal Notes) */}
      {missedEntries.length > 0 && (
        <div
          className="rounded-2xl border p-5 surface space-y-4"
          style={{ borderColor: "var(--border-dim)" }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setShowNotebook((v) => !v)}
              className="flex items-center gap-2 text-left cursor-pointer"
            >
              <BookOpen className="w-4 h-4" style={{ color: "var(--olive)" }} />
              <h3 className="font-space text-base font-bold" style={{ color: "var(--text)" }}>
                Review Notebook ({missedEntries.length})
              </h3>
              <span className="text-xs font-medium inline-flex items-center gap-1 ml-1" style={{ color: "var(--text-dim)" }}>
                {showNotebook ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              </span>
            </button>

            <div className="flex items-center gap-2">
              {showNotebook && (
                <div
                  className="flex p-0.5 rounded-lg border text-[11px] font-semibold"
                  style={{ borderColor: "var(--border-dim)", background: "var(--bg-input)" }}
                >
                  <button
                    type="button"
                    onClick={() => setNotebookGroupBy("period")}
                    className="px-2.5 py-1 rounded-md transition-colors cursor-pointer"
                    style={
                      notebookGroupBy === "period"
                        ? { background: "var(--olive)", color: "#ffffff" }
                        : { color: "var(--text-dim)" }
                    }
                  >
                    By Period
                  </button>
                  <button
                    type="button"
                    onClick={() => setNotebookGroupBy("topic")}
                    className="px-2.5 py-1 rounded-md transition-colors cursor-pointer"
                    style={
                      notebookGroupBy === "topic"
                        ? { background: "var(--olive)", color: "#ffffff" }
                        : { color: "var(--text-dim)" }
                    }
                  >
                    By Topic
                  </button>
                </div>
              )}

              <button
                type="button"
                onClick={() =>
                  handleStartRecoveryDrill(missedEntries.slice(0, 7).map((e) => e.question))
                }
                className="px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors hover:bg-[var(--bg-input)] cursor-pointer"
                style={{ borderColor: "var(--border)", color: "var(--text)" }}
              >
                Drill Notebook
              </button>
            </div>
          </div>

          {showNotebook && (
            <div className="space-y-5 pt-2 border-t" style={{ borderColor: "var(--border-dim)" }}>
              {groupedNotebook.map((group) => (
                <div key={group.label} className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span
                      className="text-[11px] font-semibold uppercase tracking-wider"
                      style={{ color: "var(--olive-text)" }}
                    >
                      {group.label}
                    </span>
                    <span className="text-[11px] font-mono" style={{ color: "var(--text-dim)" }}>
                      {group.entries.length} {group.entries.length === 1 ? "item" : "items"}
                    </span>
                  </div>

                  <div className="space-y-2.5">
                    {group.entries.map(({ item, question }) => {
                      const isEditing = editingNoteId === item.questionId;
                      return (
                        <div
                          key={item.questionId}
                          className="p-4 rounded-xl border space-y-2.5"
                          style={{ borderColor: "var(--border-dim)", background: "var(--bg-input)" }}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[11px] font-semibold" style={{ color: "var(--olive-text)" }}>
                              {shortCategoryName(question.category)} · Saved {item.missedAt}
                            </span>
                            <div className="flex items-center gap-3">
                              {!isEditing && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingNoteId(item.questionId);
                                    setEditingNoteDraft(item.userNote || "");
                                  }}
                                  className="inline-flex items-center gap-1 text-[11px] font-semibold hover:underline cursor-pointer"
                                  style={{ color: "var(--olive-text)" }}
                                >
                                  <PenLine className="w-3 h-3" />
                                  {item.userNote ? "Edit note" : "Add note"}
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => removeQuantMissedQuestion(item.questionId)}
                                className="inline-flex items-center gap-1 text-[11px] font-medium hover:underline cursor-pointer"
                                style={{ color: "var(--text-dim)" }}
                                title="Remove from review notebook"
                              >
                                <Trash2 className="w-3 h-3" />
                                Got it
                              </button>
                            </div>
                          </div>

                          <div className="text-sm font-medium" style={{ color: "var(--text)" }}>
                            <MathView>{question.question}</MathView>
                          </div>

                          {/* Personal Feynman Note Display / Inline Editor */}
                          {isEditing ? (
                            <div className="space-y-2 pt-1">
                              <input
                                type="text"
                                value={editingNoteDraft}
                                onChange={(e) => setEditingNoteDraft(e.target.value)}
                                placeholder="Write the rule in your own words..."
                                maxLength={220}
                                autoFocus
                                className="w-full px-3 py-2 rounded-lg border text-xs outline-none focus:border-[var(--olive)]"
                                style={{
                                  borderColor: "var(--border)",
                                  background: "var(--bg-card)",
                                  color: "var(--text)",
                                }}
                              />
                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => {
                                    saveQuantQuestionNote(
                                      item.questionId,
                                      question.category,
                                      editingNoteDraft
                                    );
                                    setEditingNoteId(null);
                                  }}
                                  className="px-3 py-1 rounded-lg text-xs font-semibold text-white cursor-pointer"
                                  style={{ backgroundColor: "var(--olive)" }}
                                >
                                  Save Note
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setEditingNoteId(null)}
                                  className="px-2.5 py-1 rounded-lg text-xs font-medium cursor-pointer"
                                  style={{ color: "var(--text-dim)" }}
                                >
                                  Cancel
                                </button>
                              </div>
                            </div>
                          ) : item.userNote ? (
                            <div
                              className="px-3 py-2 rounded-lg border text-xs leading-relaxed"
                              style={{
                                borderColor: "rgba(68, 78, 44, 0.3)",
                                background: "rgba(68, 78, 44, 0.08)",
                                color: "var(--text)",
                              }}
                            >
                              <strong style={{ color: "var(--olive-text)" }}>Your note: </strong>
                              {item.userNote}
                            </div>
                          ) : null}

                          <div className="text-xs leading-relaxed" style={{ color: "var(--text-dim)" }}>
                            <strong style={{ color: "var(--text)" }}>
                              Answer: <MathView>{question.options[question.answer]}</MathView> —{" "}
                            </strong>
                            <MathView>{question.explanation}</MathView>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 5. Daily Reminder Settings (Push + Calendar Fallback) */}
      {activePlan && (
        <div
          className="rounded-2xl border p-5 surface space-y-3"
          style={{ borderColor: "var(--border-dim)" }}
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <BellRing className="w-4 h-4 shrink-0" style={{ color: "var(--olive)" }} />
              <div>
                <h3 className="text-sm font-bold" style={{ color: "var(--text)" }}>
                  Daily Quant Reminders
                </h3>
                <p className="text-xs" style={{ color: "var(--text-dim)" }}>
                  {pushReminderStatus === "active"
                    ? "Push reminders are active and synced to your current Quant plan."
                    : "Get one gentle daily nudge linked straight to today's Quant set."}
                </p>
              </div>
            </div>
            {pushReminderStatus !== "active" && pushReminderStatus !== "unsupported" && (
              <button
                type="button"
                onClick={() => setShowReminderPrompt(true)}
                className="px-3.5 py-1.5 rounded-xl border text-xs font-semibold transition-colors hover:bg-[var(--bg-input)] cursor-pointer"
                style={{ borderColor: "var(--border)", color: "var(--text)" }}
              >
                Enable Push Reminder
              </button>
            )}
          </div>

          <CalendarReminderCard variant="compact" source="quant_plan" />

          {activePlan.status === "active" && (
            <div className="pt-2 flex justify-end">
              <button
                type="button"
                onClick={() => {
                  endQuantPracticePlan();
                  syncPushWithPlan(null, false);
                }}
                className="text-[11px] font-medium hover:underline cursor-pointer"
                style={{ color: "var(--text-dim)" }}
              >
                End current plan
              </button>
            </div>
          )}
        </div>
      )}

      {/* 6. Side Quests Strip (Speed Sprint · Leagues & Duels · Titans) */}
      <div className="space-y-3 pt-2">
        <div className="flex items-center justify-between gap-2">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: "var(--olive-text)" }}>
              Side Quests
            </p>
            <h3 className="font-space text-base font-bold" style={{ color: "var(--text)" }}>
              Test your speed or challenge friends
            </h3>
          </div>
          {onOpenTitans && (
            <button
              type="button"
              onClick={onOpenTitans}
              className="inline-flex items-center gap-1.5 text-xs font-semibold hover:underline cursor-pointer"
              style={{ color: "var(--olive-text)" }}
            >
              <Crown className="w-3.5 h-3.5" />
              Titans Board
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          {/* Speed Sprint Side Quest */}
          <div
            className="rounded-2xl border p-5 surface flex flex-col justify-between gap-4"
            style={{ borderColor: "var(--border-dim)" }}
          >
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Timer className="w-4 h-4" style={{ color: "var(--terra)" }} />
                  <h4 className="font-space text-sm font-bold" style={{ color: "var(--text)" }}>
                    25s Speed Sprint
                  </h4>
                </div>
                {bestAgilityScore > 0 && (
                  <span
                    className="text-[11px] font-mono font-semibold px-2 py-0.5 rounded-full"
                    style={{ background: "rgba(68, 78, 44, 0.12)", color: "var(--olive-text)" }}
                  >
                    {bestAgilityScore} pts
                  </span>
                )}
              </div>
              <p className="text-xs leading-relaxed" style={{ color: "var(--text-dim)" }}>
                Race the 25-second clock across 10 rapid problems to test your reflexes and earn Agility points.
                {bestScoreLabel ? ` Best: ${bestScoreLabel}.` : ""}
              </p>
            </div>

            <div>
              <button
                type="button"
                onClick={onSwitchToArena}
                className="px-3.5 py-2 rounded-xl border text-xs font-semibold transition-colors hover:bg-[var(--bg-input)] cursor-pointer"
                style={{ borderColor: "var(--border)", color: "var(--text)" }}
              >
                Launch Speed Sprint
              </button>
            </div>
          </div>

          {/* Leagues & Duels Side Quest */}
          <div
            className="rounded-2xl border p-5 surface flex flex-col justify-between gap-4"
            style={{ borderColor: "var(--border-dim)" }}
          >
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Swords className="w-4 h-4" style={{ color: "var(--terra)" }} />
                  <h4 className="font-space text-sm font-bold" style={{ color: "var(--text)" }}>
                    Leagues &amp; Friend Duels
                  </h4>
                </div>
                {activeLeagueCount > 0 && (
                  <span
                    className="text-[11px] font-mono font-semibold px-2 py-0.5 rounded-full"
                    style={{ background: "rgba(122, 28, 46, 0.12)", color: "var(--terra)" }}
                  >
                    {activeLeagueCount} Active
                  </span>
                )}
              </div>
              <p className="text-xs leading-relaxed" style={{ color: "var(--text-dim)" }}>
                Challenge friends to a 1-round Sprint Duel or a multi-day Marathon League with shared decks.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {onOpenLeagues && (
                <button
                  type="button"
                  onClick={onOpenLeagues}
                  className="px-3.5 py-2 rounded-xl border text-xs font-semibold transition-colors hover:bg-[var(--bg-input)] cursor-pointer"
                  style={{ borderColor: "var(--border)", color: "var(--text)" }}
                >
                  {activeLeagueCount > 0 ? "View Active Leagues" : "Browse Leagues"}
                </button>
              )}
              {onCreateDuel && (
                <button
                  type="button"
                  onClick={onCreateDuel}
                  className="px-3.5 py-2 rounded-xl text-xs font-semibold hover:underline cursor-pointer"
                  style={{ color: "var(--olive-text)" }}
                >
                  + Create Duel
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Soft-ask Push Modal when triggered after creating plan or tapping Enable */}
      {showReminderPrompt && (
        <ReminderOptInCard
          userId={profile.id}
          streak={streak.current}
          categories={mergeQuantTokenIntoCategories(settings.enabledCategories, activePlan)}
          context="quant_plan"
        />
      )}
    </div>
  );
}
