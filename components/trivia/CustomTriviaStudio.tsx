"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Crown,
  Loader2,
  Lock,
  PenLine,
  Plus,
  Sparkles,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { useAppStore } from "@/store/useAppStore";
import { useFeatureStore } from "@/store/useFeatureStore";
import { isSupabaseConfigured } from "@/lib/supabase";
import {
  createEmptyCustomQuestion,
  CUSTOM_TRIVIA_CAPS,
  type CustomTriviaDraftQuestion,
} from "@/lib/custom-trivia";
import { saveLocalLeague } from "@/lib/trivia-league";
import type { TriviaDifficulty } from "@/lib/trivia-questions";

const DRAFT_STORAGE_KEY = "fey_custom_trivia_draft_v1";
const FREE_CAP = CUSTOM_TRIVIA_CAPS.free;
const PASS_CAP = CUSTOM_TRIVIA_CAPS.host_pass;

interface SavedDraft {
  title: string;
  categoryLabel: string;
  dropsCount: number;
  questionsPerDrop: number;
  attemptPolicy: "flexible" | "host_controlled";
  questionTimerSeconds: number;
  aiBatchesUsed: number;
  questions: CustomTriviaDraftQuestion[];
}

function isQuestionComplete(q: CustomTriviaDraftQuestion): boolean {
  return (
    q.question.trim().length >= 4 &&
    q.options.every((opt) => opt.trim().length > 0) &&
    q.answer >= 0 &&
    q.answer <= 3
  );
}

function loadSavedDraft(): Partial<SavedDraft> | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(DRAFT_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Partial<SavedDraft>) : null;
  } catch {
    return null;
  }
}

export default function CustomTriviaStudio({ embedded = false }: { embedded?: boolean }) {
  const router = useRouter();
  const profile = useAppStore((s) => s.profile);
  const isOnboarded = useAppStore((s) => s.isOnboarded);
  const authUserId = useAppStore((s) => s.authUserId);
  const authEmail = useAppStore((s) => s.authEmail);
  const isCloudSynced = useAppStore((s) => s.isCloudSynced);
  const openClaimAccountPrompt = useAppStore((s) => s.openClaimAccountPrompt);
  const enableCustomTrivia = useFeatureStore((s) => s.features.enableCustomTrivia);
  const fetchFeatures = useFeatureStore((s) => s.fetchFeatures);

  useEffect(() => {
    fetchFeatures();
  }, [fetchFeatures]);

  const hasClaimedIdentity = Boolean(
    authUserId ||
      authEmail ||
      (authEmail && isCloudSynced) ||
      profile.hasClaimedAccount ||
      (typeof profile.email === "string" && profile.email.trim().length > 0)
  );
  const isSignedIn =
    hasClaimedIdentity ||
    (!isSupabaseConfigured && isOnboarded && Boolean(profile.username?.trim()));

  const effectiveUserId =
    authUserId ||
    (profile.id && profile.id !== "local-scholar" && profile.id !== "anonymous"
      ? profile.id
      : authEmail || profile.email || (profile.username ? `scholar_${profile.username.trim().toLowerCase()}` : ""));

  const [title, setTitle] = useState(() => {
    const d = loadSavedDraft();
    return typeof d?.title === "string" ? d.title : "";
  });
  const [categoryLabel, setCategoryLabel] = useState(() => {
    const d = loadSavedDraft();
    return typeof d?.categoryLabel === "string" && d.categoryLabel.trim() ? d.categoryLabel : "Custom";
  });
  const [dropsCount, setDropsCount] = useState<number>(() => {
    const d = loadSavedDraft();
    return typeof d?.dropsCount === "number" && d.dropsCount >= 1 && d.dropsCount <= 3 ? d.dropsCount : 1;
  });
  const [questionsPerDrop, setQuestionsPerDrop] = useState<number>(() => {
    const d = loadSavedDraft();
    return typeof d?.questionsPerDrop === "number" && d.questionsPerDrop >= 3 && d.questionsPerDrop <= 10
      ? d.questionsPerDrop
      : 5;
  });
  const [attemptPolicy, setAttemptPolicy] = useState<"flexible" | "host_controlled">(() => {
    const d = loadSavedDraft();
    return d?.attemptPolicy === "host_controlled" ? "host_controlled" : "flexible";
  });
  const [questionTimerSeconds, setQuestionTimerSeconds] = useState<number>(() => {
    const d = loadSavedDraft();
    return typeof d?.questionTimerSeconds === "number" ? d.questionTimerSeconds : 25;
  });
  const [questions, setQuestions] = useState<CustomTriviaDraftQuestion[]>(() => {
    const d = loadSavedDraft();
    if (Array.isArray(d?.questions) && d.questions.length > 0) {
      return d.questions.slice(0, FREE_CAP.maxQuestions);
    }
    return [
      createEmptyCustomQuestion(1),
      createEmptyCustomQuestion(2),
      createEmptyCustomQuestion(3),
    ];
  });
  const [aiBatchesUsed, setAiBatchesUsed] = useState(() => {
    const d = loadSavedDraft();
    return typeof d?.aiBatchesUsed === "number" ? d.aiBatchesUsed : 0;
  });

  // AI Generator state
  const [aiPrompt, setAiPrompt] = useState("");
  const [aiDifficulty, setAiDifficulty] = useState<"mixed" | TriviaDifficulty>("mixed");
  const [aiCount, setAiCount] = useState<number>(FREE_CAP.maxAiQuestionsPerGen);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiNotice, setAiNotice] = useState<string | null>(null);

  // Publish & Host Pass modal state
  const [publishing, setPublishing] = useState(false);
  const [publishError, setPublishError] = useState<string | null>(null);
  const [showPassModal, setShowPassModal] = useState(false);

  // Auto-save draft
  useEffect(() => {
    try {
      const payload: SavedDraft = {
        title,
        categoryLabel,
        dropsCount,
        questionsPerDrop,
        attemptPolicy,
        questionTimerSeconds,
        aiBatchesUsed,
        questions,
      };
      localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(payload));
    } catch {
      /* ignore storage quota errors */
    }
  }, [title, categoryLabel, dropsCount, questionsPerDrop, attemptPolicy, questionTimerSeconds, aiBatchesUsed, questions]);

  const targetTotalQuestions = Math.min(FREE_CAP.maxQuestions, dropsCount * questionsPerDrop);
  const hostDisplayName =
    (profile.username && profile.username.trim() && profile.username.trim() !== "Scholar" && profile.username.trim() !== "Learner"
      ? profile.username.trim()
      : profile.username?.trim()) ||
    authEmail?.split("@")[0] ||
    "Host";

  function handleChangeDrops(nextDrops: number) {
    if (nextDrops > 3) {
      setShowPassModal(true);
      return;
    }
    const maxQPerDrop = Math.floor(FREE_CAP.maxQuestions / nextDrops);
    const nextQPerDrop = Math.min(questionsPerDrop, maxQPerDrop);
    setDropsCount(nextDrops);
    setQuestionsPerDrop(Math.max(3, nextQPerDrop));
  }

  function handleChangeQuestionsPerDrop(nextQ: number) {
    if (dropsCount * nextQ > FREE_CAP.maxQuestions) {
      setShowPassModal(true);
      return;
    }
    setQuestionsPerDrop(nextQ);
  }

  const completeCount = useMemo(
    () => questions.filter(isQuestionComplete).length,
    [questions]
  );
  const remainingSlots = Math.max(0, FREE_CAP.maxQuestions - questions.length);
  const canUseFreeAi = aiBatchesUsed < FREE_CAP.maxAiGenerations;

  function updateQuestion(id: string, patch: Partial<CustomTriviaDraftQuestion>) {
    setQuestions((prev) => prev.map((q) => (q.id === id ? { ...q, ...patch } : q)));
  }

  function updateOption(id: string, optIndex: number, value: string) {
    setQuestions((prev) =>
      prev.map((q) => {
        if (q.id !== id) return q;
        const nextOpts = [...q.options] as [string, string, string, string];
        nextOpts[optIndex] = value;
        return { ...q, options: nextOpts };
      })
    );
  }

  function handleAddManualQuestion() {
    if (questions.length >= FREE_CAP.maxQuestions) {
      setShowPassModal(true);
      return;
    }
    setQuestions((prev) => [...prev, createEmptyCustomQuestion(prev.length + 1)]);
  }

  function handleDeleteQuestion(id: string) {
    setQuestions((prev) => {
      const filtered = prev.filter((q) => q.id !== id);
      return filtered.length > 0 ? filtered : [createEmptyCustomQuestion(1)];
    });
  }

  async function handleGenerateWithAi() {
    setAiError(null);
    setAiNotice(null);

    if (!canUseFreeAi) {
      setShowPassModal(true);
      return;
    }

    const cleanPrompt = aiPrompt.trim();
    if (cleanPrompt.length < 4) {
      setAiError("Describe a topic, theme, or paste a few notes first.");
      return;
    }

    // Replace blank starter cards first so generating 5 questions on a fresh draft doesn't hit the 10-question cap awkwardly
    const nonEmptyExisting = questions.filter(
      (q) => q.question.trim().length > 0 || q.options.some((o) => o.trim().length > 0)
    );
    const availableAfterTrim = FREE_CAP.maxQuestions - nonEmptyExisting.length;
    if (availableAfterTrim <= 0) {
      setShowPassModal(true);
      return;
    }

    const targetCount = Math.min(aiCount, availableAfterTrim, FREE_CAP.maxAiQuestionsPerGen);

    setAiLoading(true);
    try {
      const res = await fetch("/api/ai/generate-trivia", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: effectiveUserId,
          prompt: cleanPrompt,
          count: targetCount,
          difficulty: aiDifficulty,
          categoryLabel: categoryLabel.trim() || "Custom",
          existingQuestions: nonEmptyExisting.map((q) => q.question),
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success || !Array.isArray(json.questions)) {
        setAiError(json.error || "Could not generate questions right now.");
        return;
      }

      const nextList = [...nonEmptyExisting, ...(json.questions as CustomTriviaDraftQuestion[])].slice(
        0,
        FREE_CAP.maxQuestions
      );
      setQuestions(nextList);
      setAiBatchesUsed((prev) => prev + 1);
      setAiNotice(`Added ${json.questions.length} draft questions. Review and edit any wording before publishing.`);
    } catch {
      setAiError("Network error while generating questions.");
    } finally {
      setAiLoading(false);
    }
  }

  async function handlePublish() {
    setPublishError(null);

    if (!title.trim()) {
      setPublishError("Give your Custom Trivia game a title first.");
      return;
    }

    const readyQuestions = questions.filter(isQuestionComplete);
    const minRequired = Math.max(3, dropsCount);
    if (readyQuestions.length < minRequired) {
      setPublishError(
        `Complete at least ${minRequired} questions (with 4 options each) for ${dropsCount} ${dropsCount === 1 ? "drop" : "drops"}.`
      );
      return;
    }

    setPublishing(true);
    try {
      const res = await fetch("/api/trivia/league", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          creatorName: hostDisplayName,
          creatorId: effectiveUserId,
          durationDays: dropsCount,
          questionsPerDay: Math.min(questionsPerDrop, Math.ceil(readyQuestions.length / dropsCount)),
          difficulty: "mixed",
          category: categoryLabel.trim() || "Custom",
          attemptPolicy: dropsCount > 1 ? attemptPolicy : "flexible",
          timerMode: "per_question",
          questionTimerSeconds,
          customQuestions: readyQuestions,
        }),
      });
      const json = await res.json();
      if (res.status === 402 || json?.requiresHostPass) {
        setShowPassModal(true);
        return;
      }
      if (!res.ok || !json.success || !json.league) {
        setPublishError(json.error || "Could not publish your custom game.");
        return;
      }

      saveLocalLeague(json.league, true);
      try {
        localStorage.removeItem(DRAFT_STORAGE_KEY);
      } catch {
        /* ignore */
      }
      router.push(`/games/trivia/league/${json.league.code}`);
    } catch {
      setPublishError("Network error while publishing.");
    } finally {
      setPublishing(false);
    }
  }

  // Feature flag gate (controlled from /admin -> Feature Controls)
  if (!enableCustomTrivia) {
    return (
      <div className="max-w-xl mx-auto px-4 py-12">
        <Link
          href="/games/trivia"
          className="inline-flex items-center gap-1.5 text-xs font-mono mb-6 transition-colors hover:opacity-80"
          style={{ color: "var(--text-mute)" }}
        >
          <ArrowLeft size={14} />
          <span>Back to Trivia</span>
        </Link>

        <div
          className="surface border rounded-3xl p-7 sm:p-8 space-y-4 text-center"
          style={{ borderColor: "var(--border)" }}
        >
          <div
            className="w-12 h-12 rounded-2xl mx-auto flex items-center justify-center border"
            style={{ borderColor: "var(--border-dim)", background: "var(--bg-input)", color: "var(--olive)" }}
          >
            <Sparkles size={20} />
          </div>
          <h1 className="font-serif text-2xl font-bold" style={{ color: "var(--text)" }}>
            Custom Trivia Is Launching Soon
          </h1>
          <p className="text-sm leading-relaxed max-w-md mx-auto" style={{ color: "var(--text-dim)" }}>
            We&apos;re putting the final touches on Custom Trivia Studio and Host Passes. Check back
            shortly or start a standard Trivia League in the meantime.
          </p>
          <div className="pt-2">
            <Link
              href="/games/trivia"
              className="inline-block px-6 py-3 rounded-xl text-sm font-bold text-white transition-opacity hover:opacity-95"
              style={{ background: "var(--terra)" }}
            >
              Return to Trivia
            </Link>
          </div>
        </div>
      </div>
    );
  }

  // Signed-in gate
  if (!isSignedIn) {
    return (
      <div className={embedded ? "max-w-xl mx-auto py-4" : "max-w-xl mx-auto px-4 py-12"}>
        {!embedded && (
          <Link
            href="/games"
            className="inline-flex items-center gap-1.5 text-xs font-mono mb-6 transition-colors hover:opacity-80"
            style={{ color: "var(--text-mute)" }}
          >
            <ArrowLeft size={14} />
            <span>Back to The Parlor</span>
          </Link>
        )}

        <div
          className="surface border rounded-3xl p-7 sm:p-8 space-y-5 text-center"
          style={{ borderColor: "var(--border)" }}
        >
          <div
            className="w-12 h-12 rounded-2xl mx-auto flex items-center justify-center border"
            style={{ borderColor: "var(--border-dim)", background: "var(--bg-input)", color: "var(--olive)" }}
          >
            <Lock size={20} />
          </div>

          <div className="space-y-2">
            <h1 className="font-serif text-2xl font-bold" style={{ color: "var(--text)" }}>
              Sign in to Create Custom Trivia
            </h1>
            <p className="text-sm leading-relaxed max-w-md mx-auto" style={{ color: "var(--text-dim)" }}>
              Create your own trivia game from scratch or draft questions with AI. Signing in keeps your
              custom packs, drafts, and Host Passes linked to your profile across devices.
            </p>
          </div>

          <div
            className="rounded-2xl border p-4 text-left text-xs space-y-2"
            style={{ borderColor: "var(--border-dim)", background: "var(--bg-input)" }}
          >
            <div className="font-mono font-bold uppercase text-[10px]" style={{ color: "var(--olive)" }}>
              Free Starter Tier Included
            </div>
            <p style={{ color: "var(--text-dim)" }}>
              Up to <strong>{FREE_CAP.maxQuestions} questions</strong>,{" "}
              <strong>1 AI starter batch</strong> (5 questions), and{" "}
              <strong>{FREE_CAP.maxPlayers} players</strong> per game. Guests always play free.
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            <button
              type="button"
              onClick={() => openClaimAccountPrompt()}
              className="px-6 py-3 rounded-xl text-sm font-bold text-white transition-opacity hover:opacity-95 cursor-pointer"
              style={{ background: "var(--terra)" }}
            >
              Sign In or Create Account
            </button>
            <Link
              href="/games"
              className="px-5 py-3 rounded-xl border text-sm font-semibold transition-colors hover:bg-[var(--bg-input)]"
              style={{ borderColor: "var(--border-dim)", color: "var(--text)" }}
            >
              Back to The Parlor
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={embedded ? "space-y-6" : "max-w-4xl mx-auto px-4 sm:px-6 py-6 sm:py-8 pb-24 space-y-6"}>
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          {!embedded && (
            <Link
              href="/games"
              className="p-2 rounded-xl border hover:bg-[var(--bg-input)] transition-colors"
              style={{ borderColor: "var(--border-dim)", color: "var(--text-dim)" }}
              aria-label="Back to The Parlor"
            >
              <ArrowLeft size={16} />
            </Link>
          )}
          <div>
            <div className="flex items-center gap-2">
              <h1 className="font-serif text-xl sm:text-2xl font-bold" style={{ color: "var(--text)" }}>
                Custom Trivia Studio
              </h1>
              <span
                className="text-[10px] font-mono font-bold uppercase px-2 py-0.5 rounded-full border"
                style={{ borderColor: "var(--olive)", color: "var(--olive)" }}
              >
                Free Tier
              </span>
            </div>
            <p className="text-xs" style={{ color: "var(--text-dim)" }}>
              Write your own questions or generate a draft with AI, then share one link with friends.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setShowPassModal(true)}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border text-xs font-mono font-semibold hover:bg-[var(--bg-input)] transition-colors cursor-pointer"
          style={{ borderColor: "var(--gold)", color: "var(--gold)" }}
        >
          <Crown size={13} />
          <span>Host Pass (Up to 50 Qs)</span>
        </button>
      </div>

      {/* Cap Meter Strip */}
      <div
        className="surface border rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3 text-xs font-mono"
        style={{ borderColor: "var(--border-dim)" }}
      >
        <div className="flex flex-wrap items-center gap-4">
          <span>
            Questions:{" "}
            <strong style={{ color: questions.length >= FREE_CAP.maxQuestions ? "var(--gold)" : "var(--text)" }}>
              {questions.length} / {FREE_CAP.maxQuestions}
            </strong>
          </span>
          <span>
            Ready to publish:{" "}
            <strong style={{ color: completeCount >= 3 ? "var(--olive)" : "var(--text-dim)" }}>
              {completeCount}
            </strong>
          </span>
          <span className="inline-flex items-center gap-1" style={{ color: "var(--text-dim)" }}>
            <Users size={12} />
            Up to {FREE_CAP.maxPlayers} players
          </span>
        </div>
        <span style={{ color: canUseFreeAi ? "var(--olive)" : "var(--text-mute)" }}>
          AI Starter Batch: {canUseFreeAi ? "1 available" : "Used (1/1)"}
        </span>
      </div>

      {/* Step 1: Game Setup */}
      <section
        className="surface border rounded-2xl p-5 sm:p-6 space-y-4"
        style={{ borderColor: "var(--border-dim)" }}
      >
        <div className="flex items-center gap-2 text-xs font-mono uppercase font-bold" style={{ color: "var(--olive)" }}>
          <PenLine size={14} />
          <span>Game Details</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="sm:col-span-2">
            <label htmlFor="custom-title" className="block text-xs font-medium mb-1.5" style={{ color: "var(--text-dim)" }}>
              Game Title
            </label>
            <input
              id="custom-title"
              type="text"
              maxLength={80}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Lagos 90s Pop Culture Night or Team Q1 Trivia"
              className="w-full px-3.5 py-2.5 rounded-xl border text-sm focus:outline-none focus:ring-1 focus:ring-[var(--olive)]"
              style={{ borderColor: "var(--border-dim)", background: "var(--bg-input)", color: "var(--text)" }}
            />
          </div>

          <div>
            <label htmlFor="custom-category" className="block text-xs font-medium mb-1.5" style={{ color: "var(--text-dim)" }}>
              Topic Label
            </label>
            <input
              id="custom-category"
              type="text"
              maxLength={40}
              value={categoryLabel}
              onChange={(e) => setCategoryLabel(e.target.value)}
              placeholder="Custom"
              className="w-full px-3.5 py-2.5 rounded-xl border text-sm focus:outline-none focus:ring-1 focus:ring-[var(--olive)]"
              style={{ borderColor: "var(--border-dim)", background: "var(--bg-input)", color: "var(--text)" }}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t" style={{ borderColor: "var(--border-dim)" }}>
          {/* Number of Drops */}
          <div>
            <span className="block text-xs font-medium mb-1.5" style={{ color: "var(--text-dim)" }}>
              Number of Drops
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              {[1, 2, 3].map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => handleChangeDrops(d)}
                  className="px-3 py-1.5 rounded-lg border text-xs font-mono font-semibold transition-colors cursor-pointer"
                  style={{
                    borderColor: dropsCount === d ? "var(--olive)" : "var(--border-dim)",
                    background: dropsCount === d ? "rgba(68, 78, 44, 0.14)" : "var(--bg-input)",
                    color: dropsCount === d ? "var(--olive)" : "var(--text-dim)",
                  }}
                >
                  {d} {d === 1 ? "Drop" : "Drops"}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setShowPassModal(true)}
                className="px-2.5 py-1.5 rounded-lg border text-[11px] font-mono transition-colors cursor-pointer hover:bg-[var(--bg-input)]"
                style={{ borderColor: "var(--gold)", color: "var(--gold)" }}
              >
                5–10
              </button>
            </div>
          </div>

          {/* Questions per Drop */}
          <div>
            <span className="block text-xs font-medium mb-1.5" style={{ color: "var(--text-dim)" }}>
              Questions per Drop
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              {[3, 5, 10].map((qCount) => {
                const exceedsFree = dropsCount * qCount > FREE_CAP.maxQuestions;
                return (
                  <button
                    key={qCount}
                    type="button"
                    onClick={() => handleChangeQuestionsPerDrop(qCount)}
                    className="px-3 py-1.5 rounded-lg border text-xs font-mono font-semibold transition-colors cursor-pointer"
                    style={{
                      borderColor: questionsPerDrop === qCount ? "var(--olive)" : "var(--border-dim)",
                      background: questionsPerDrop === qCount ? "rgba(68, 78, 44, 0.14)" : "var(--bg-input)",
                      color: exceedsFree
                        ? "var(--text-mute)"
                        : questionsPerDrop === qCount
                        ? "var(--olive)"
                        : "var(--text-dim)",
                    }}
                  >
                    {qCount} Qs
                  </button>
                );
              })}
            </div>
          </div>

          {/* Time per Question */}
          <div>
            <span className="block text-xs font-medium mb-1.5" style={{ color: "var(--text-dim)" }}>
              Time per Question
            </span>
            <div className="flex items-center gap-1.5">
              {[15, 25, 40].map((sec) => (
                <button
                  key={sec}
                  type="button"
                  onClick={() => setQuestionTimerSeconds(sec)}
                  className="px-3 py-1.5 rounded-lg border text-xs font-mono font-semibold transition-colors cursor-pointer"
                  style={{
                    borderColor: questionTimerSeconds === sec ? "var(--olive)" : "var(--border-dim)",
                    background: questionTimerSeconds === sec ? "rgba(68, 78, 44, 0.14)" : "var(--bg-input)",
                    color: questionTimerSeconds === sec ? "var(--olive)" : "var(--text-dim)",
                  }}
                >
                  {sec}s
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 text-xs pt-1" style={{ color: "var(--text-dim)" }}>
          <span>
            Plan: <strong style={{ color: "var(--text)" }}>{dropsCount} {dropsCount === 1 ? "Drop" : "Drops"} × {questionsPerDrop} Qs = {targetTotalQuestions} questions</strong> · Host: <strong style={{ color: "var(--text)" }}>{hostDisplayName}</strong>
          </span>

          {dropsCount > 1 && (
            <div className="flex items-center gap-2">
              <span className="font-mono text-[11px]" style={{ color: "var(--text-mute)" }}>Quiz Schedule:</span>
              {(["flexible", "host_controlled"] as const).map((pol) => (
                <button
                  key={pol}
                  type="button"
                  onClick={() => setAttemptPolicy(pol)}
                  className="px-2.5 py-1 rounded-lg border text-[11px] font-mono font-semibold cursor-pointer"
                  style={{
                    borderColor: attemptPolicy === pol ? "var(--olive)" : "var(--border-dim)",
                    background: attemptPolicy === pol ? "rgba(68, 78, 44, 0.14)" : "var(--bg-input)",
                    color: attemptPolicy === pol ? "var(--olive)" : "var(--text-dim)",
                  }}
                >
                  {pol === "flexible" ? "Daily Drops" : "Host Unlocks"}
                </button>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Step 2: AI Draft Generator */}
      <section
        className="surface border rounded-2xl p-5 sm:p-6 space-y-4"
        style={{ borderColor: "var(--border-dim)" }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-mono uppercase font-bold" style={{ color: "var(--olive)" }}>
            <Sparkles size={14} />
            <span>Draft Questions with AI</span>
          </div>
          <span className="text-[11px] font-mono" style={{ color: "var(--text-mute)" }}>
            {canUseFreeAi
              ? `1 free batch included (up to ${FREE_CAP.maxAiQuestionsPerGen} questions)`
              : "Free AI batch used — Host Pass unlocks 5 batches"}
          </span>
        </div>

        <textarea
          rows={3}
          maxLength={1200}
          value={aiPrompt}
          onChange={(e) => setAiPrompt(e.target.value)}
          placeholder="Describe your theme or paste notes, inside jokes, or study facts (e.g., 'Afrobeats history from 2010 to 2026' or 'Inside jokes about our product team...')"
          className="w-full px-3.5 py-2.5 rounded-xl border text-sm focus:outline-none focus:ring-1 focus:ring-[var(--olive)] resize-none"
          style={{ borderColor: "var(--border-dim)", background: "var(--bg-input)", color: "var(--text)" }}
        />

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <select
              aria-label="AI question count"
              value={aiCount}
              onChange={(e) => setAiCount(Number(e.target.value))}
              className="px-3 py-2 rounded-xl border text-xs font-mono"
              style={{ borderColor: "var(--border-dim)", background: "var(--bg-input)", color: "var(--text)" }}
            >
              <option value={3}>3 questions</option>
              <option value={5}>5 questions (Free max)</option>
            </select>

            <select
              aria-label="AI question difficulty"
              value={aiDifficulty}
              onChange={(e) => setAiDifficulty(e.target.value as "mixed" | TriviaDifficulty)}
              className="px-3 py-2 rounded-xl border text-xs font-mono"
              style={{ borderColor: "var(--border-dim)", background: "var(--bg-input)", color: "var(--text)" }}
            >
              <option value="mixed">Mixed difficulty</option>
              <option value="easy">Easy</option>
              <option value="medium">Medium</option>
              <option value="hard">Hard</option>
            </select>
          </div>

          <button
            type="button"
            onClick={handleGenerateWithAi}
            disabled={aiLoading}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-mono font-bold text-white transition-opacity cursor-pointer disabled:opacity-60"
            style={{ background: canUseFreeAi ? "var(--olive)" : "var(--gold)" }}
          >
            {aiLoading ? <Loader2 size={14} className="animate-spin" /> : <Sparkles size={14} />}
            <span>
              {aiLoading
                ? "Generating..."
                : canUseFreeAi
                ? "Generate Draft Questions"
                : "Unlock More AI Batches"}
            </span>
          </button>
        </div>

        {aiError && (
          <p className="text-xs font-mono" style={{ color: "var(--red)" }}>
            {aiError}
          </p>
        )}
        {aiNotice && (
          <p className="text-xs font-mono flex items-center gap-1.5" style={{ color: "var(--olive)" }}>
            <CheckCircle2 size={13} />
            <span>{aiNotice}</span>
          </p>
        )}
      </section>

      {/* Step 3: Editable Question List */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-serif text-lg font-bold" style={{ color: "var(--text)" }}>
              Questions ({questions.length} / {FREE_CAP.maxQuestions})
            </h2>
            <p className="text-xs" style={{ color: "var(--text-dim)" }}>
              Select the circle next to the correct answer for each question. Minimum 3 complete questions to publish.
            </p>
          </div>

          <button
            type="button"
            onClick={handleAddManualQuestion}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border text-xs font-mono font-semibold hover:bg-[var(--bg-input)] transition-colors cursor-pointer"
            style={{ borderColor: "var(--border-dim)", color: "var(--text)" }}
          >
            <Plus size={14} />
            <span>
              {remainingSlots > 0 ? "Add Question" : "Need More Than 10?"}
            </span>
          </button>
        </div>

        <div className="space-y-4">
          {questions.map((q, idx) => {
            const complete = isQuestionComplete(q);
            return (
              <div
                key={q.id}
                className="surface border rounded-2xl p-5 space-y-3.5"
                style={{ borderColor: complete ? "var(--border)" : "var(--border-dim)" }}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      className="text-[11px] font-mono font-bold px-2 py-0.5 rounded-lg"
                      style={{ background: "var(--bg-input)", color: "var(--olive)" }}
                    >
                      Q{idx + 1}
                    </span>
                    {dropsCount > 1 && (
                      <span
                        className="text-[10px] font-mono font-semibold px-2 py-0.5 rounded-lg border"
                        style={{ borderColor: "var(--border-dim)", color: "var(--text-dim)" }}
                      >
                        Drop {Math.min(dropsCount, Math.floor(idx / questionsPerDrop) + 1)}
                      </span>
                    )}
                    {q.source === "ai" && (
                      <span
                        className="text-[10px] font-mono uppercase px-2 py-0.5 rounded-full border"
                        style={{ borderColor: "var(--border-dim)", color: "var(--text-mute)" }}
                      >
                        AI Draft
                      </span>
                    )}
                    {complete && (
                      <span className="text-[11px] font-mono inline-flex items-center gap-1" style={{ color: "var(--olive)" }}>
                        <Check size={12} /> Ready
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <select
                      aria-label={`Difficulty for question ${idx + 1}`}
                      value={q.difficulty}
                      onChange={(e) =>
                        updateQuestion(q.id, { difficulty: e.target.value as TriviaDifficulty })
                      }
                      className="px-2 py-1 rounded-lg border text-[11px] font-mono"
                      style={{ borderColor: "var(--border-dim)", background: "var(--bg-input)", color: "var(--text-dim)" }}
                    >
                      <option value="easy">Easy</option>
                      <option value="medium">Medium</option>
                      <option value="hard">Hard</option>
                    </select>

                    <button
                      type="button"
                      onClick={() => handleDeleteQuestion(q.id)}
                      className="p-1.5 rounded-lg hover:bg-[var(--bg-input)] transition-colors cursor-pointer"
                      style={{ color: "var(--text-mute)" }}
                      aria-label={`Delete question ${idx + 1}`}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>

                <input
                  type="text"
                  maxLength={260}
                  value={q.question}
                  onChange={(e) => updateQuestion(q.id, { question: e.target.value })}
                  placeholder="Type your trivia question..."
                  className="w-full px-3.5 py-2.5 rounded-xl border text-sm font-medium focus:outline-none focus:ring-1 focus:ring-[var(--olive)]"
                  style={{ borderColor: "var(--border-dim)", background: "var(--bg-input)", color: "var(--text)" }}
                />

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {q.options.map((opt, optIdx) => {
                    const isCorrect = q.answer === optIdx;
                    return (
                      <div
                        key={optIdx}
                        className="flex items-center gap-2 px-3 py-2 rounded-xl border transition-colors"
                        style={{
                          borderColor: isCorrect ? "var(--olive)" : "var(--border-dim)",
                          background: isCorrect ? "rgba(68, 78, 44, 0.08)" : "var(--bg-input)",
                        }}
                      >
                        <button
                          type="button"
                          onClick={() => updateQuestion(q.id, { answer: optIdx })}
                          aria-label={`Mark option ${optIdx + 1} as correct`}
                          className="w-5 h-5 rounded-full border flex items-center justify-center shrink-0 cursor-pointer transition-colors"
                          style={{
                            borderColor: isCorrect ? "var(--olive)" : "var(--text-mute)",
                            background: isCorrect ? "var(--olive)" : "transparent",
                            color: "#fff",
                          }}
                        >
                          {isCorrect && <Check size={11} />}
                        </button>
                        <input
                          type="text"
                          maxLength={120}
                          value={opt}
                          onChange={(e) => updateOption(q.id, optIdx, e.target.value)}
                          placeholder={`Option ${String.fromCharCode(65 + optIdx)}`}
                          className="w-full bg-transparent text-xs focus:outline-none"
                          style={{ color: "var(--text)" }}
                        />
                      </div>
                    );
                  })}
                </div>

                <input
                  type="text"
                  maxLength={320}
                  value={q.explanation}
                  onChange={(e) => updateQuestion(q.id, { explanation: e.target.value })}
                  placeholder="Optional short explanation shown after players answer..."
                  className="w-full px-3 py-2 rounded-xl border text-xs focus:outline-none focus:ring-1 focus:ring-[var(--olive)]"
                  style={{ borderColor: "var(--border-dim)", background: "transparent", color: "var(--text-dim)" }}
                />
              </div>
            );
          })}
        </div>
      </section>

      {/* Publish Footer */}
      <div
        className="surface border rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4"
        style={{ borderColor: "var(--border)" }}
      >
        <div className="space-y-0.5">
          <div className="text-sm font-semibold" style={{ color: "var(--text)" }}>
            Ready to share with friends?
          </div>
          <p className="text-xs" style={{ color: "var(--text-dim)" }}>
            {publishError ? (
              <span style={{ color: "var(--red)" }}>{publishError}</span>
            ) : (
              `${completeCount} complete question${completeCount === 1 ? "" : "s"} · Guests join free via one link`
            )}
          </p>
        </div>

        <button
          type="button"
          onClick={handlePublish}
          disabled={publishing || completeCount < 3}
          className="px-6 py-3 rounded-xl text-sm font-bold text-white transition-opacity cursor-pointer disabled:opacity-50"
          style={{ background: "var(--terra)" }}
        >
          {publishing ? "Publishing..." : "Publish Custom Trivia"}
        </button>
      </div>

      {/* Host Pass Preview Modal (Phase B Paystack hook-in) */}
      {showPassModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-[2px]"
          onClick={() => setShowPassModal(false)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="host-pass-modal-title"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-md rounded-2xl border p-6 shadow-2xl space-y-4"
            style={{ background: "var(--bg-card)", borderColor: "var(--border)" }}
          >
            <button
              type="button"
              onClick={() => setShowPassModal(false)}
              aria-label="Close Host Pass dialog"
              className="absolute top-4 right-4 p-1.5 rounded-lg hover:bg-[var(--bg-input)] cursor-pointer"
              style={{ color: "var(--text-mute)" }}
            >
              <X size={16} />
            </button>

            <div className="flex items-center gap-2.5 pr-8">
              <div
                className="w-9 h-9 rounded-xl flex items-center justify-center border"
                style={{ borderColor: "var(--gold)", color: "var(--gold)", background: "var(--bg-input)" }}
              >
                <Crown size={18} />
              </div>
              <div>
                <h3 id="host-pass-modal-title" className="font-serif text-lg font-bold" style={{ color: "var(--text)" }}>
                  One-Time Host Pass
                </h3>
                <p className="text-xs font-mono" style={{ color: "var(--gold)" }}>
                  ₦{PASS_CAP.priceNgn.toLocaleString()} (~${PASS_CAP.priceUsd}) · No subscription
                </p>
              </div>
            </div>

            <p className="text-xs leading-relaxed" style={{ color: "var(--text-dim)" }}>
              Pay once per event or group league. Your friends always join and play for free.
            </p>

            <ul className="space-y-2 text-xs" style={{ color: "var(--text)" }}>
              <li className="flex items-center gap-2">
                <Check size={14} style={{ color: "var(--olive)" }} />
                <span>Up to <strong>{PASS_CAP.maxQuestions} custom questions</strong> across 1–{PASS_CAP.maxDrops} Drops</span>
              </li>
              <li className="flex items-center gap-2">
                <Check size={14} style={{ color: "var(--olive)" }} />
                <span>Up to <strong>{PASS_CAP.maxAiGenerations} AI question batches</strong> (up to {PASS_CAP.maxAiQuestionsPerGen} questions each)</span>
              </li>
              <li className="flex items-center gap-2">
                <Check size={14} style={{ color: "var(--olive)" }} />
                <span>Up to <strong>{PASS_CAP.maxPlayers} players</strong> on one live leaderboard</span>
              </li>
            </ul>

            <div
              className="rounded-xl border p-3 text-[11px] font-mono"
              style={{ borderColor: "var(--border-dim)", background: "var(--bg-input)", color: "var(--text-dim)" }}
            >
              Paystack checkout is launching next. For now, you can publish free custom games with up to{" "}
              {FREE_CAP.maxQuestions} questions and {FREE_CAP.maxPlayers} players.
            </div>

            <button
              type="button"
              onClick={() => setShowPassModal(false)}
              className="w-full py-2.5 rounded-xl text-xs font-bold text-white cursor-pointer"
              style={{ background: "var(--terra)" }}
            >
              Continue with Free Tier
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
