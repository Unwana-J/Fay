import {
  MATHLETICS_CATEGORIES,
  MATHLETICS_QUESTIONS,
  getMathleticsQuestionById,
  type MathleticsCategory,
  type MathleticsDifficulty,
  type MathleticsQuestion,
} from "@/lib/mathletics-questions";
import { todayStr, uid } from "@/lib/utils";

export type QuantMasteryTier = "foundation" | "building" | "solid" | "strong";

export type QuantLevelLabel = "Foundation" | "Building" | "Fluent" | "Sharp" | "Master";

export interface QuantCategorySkill {
  category: MathleticsCategory;
  score: number; // 0 - 100
  tier: QuantMasteryTier;
  attempted: number;
  correct: number;
  avgSeconds: number | null;
}

export interface QuantAssessmentSnapshot {
  id: string;
  date: string; // YYYY-MM-DD
  timestamp: number;
  overallScore: number; // 0 - 100
  levelLabel: QuantLevelLabel;
  source: "diagnostic" | "history" | "manual";
  categories: Record<MathleticsCategory, QuantCategorySkill>;
  questionIds: string[];
}

export interface QuantMissedItem {
  questionId: string;
  category: MathleticsCategory;
  missedAt: string; // YYYY-MM-DD
  nextReviewDate: string; // YYYY-MM-DD
  missCount: number;
  consecutiveCorrect: number;
  markedTricky?: boolean;
  userNote?: string;
}

export interface QuantDailyLog {
  date: string; // YYYY-MM-DD
  dayNumber: number; // 1..durationDays
  correct: number;
  total: number;
  isExtra?: boolean;
  timestamp: number;
}

export interface QuantPracticePlan {
  id: string;
  createdAt: number;
  startDate: string; // YYYY-MM-DD
  durationDays: 7 | 14 | 30;
  dailyQuestionCount: 5 | 7 | 10;
  focusCategories: MathleticsCategory[];
  completedDates: string[]; // unique YYYY-MM-DD dates completed
  logs: QuantDailyLog[];
  status: "active" | "completed";
  completedAt?: number;
  baselineAssessment: QuantAssessmentSnapshot | null;
  recheckAssessment: QuantAssessmentSnapshot | null;
}

export interface QuantPlanState {
  latestAssessment: QuantAssessmentSnapshot | null;
  assessmentHistory: QuantAssessmentSnapshot[];
  categorySkills: Partial<Record<MathleticsCategory, QuantCategorySkill>>;
  activePlan: QuantPracticePlan | null;
  completedPlans: QuantPracticePlan[];
  missedQueue: QuantMissedItem[];
}

export const INITIAL_QUANT_PLAN_STATE: QuantPlanState = {
  latestAssessment: null,
  assessmentHistory: [],
  categorySkills: {},
  activePlan: null,
  completedPlans: [],
  missedQueue: [],
};

export interface QuantAnswerRecord {
  question: MathleticsQuestion;
  isCorrect: boolean;
  timeSpentSeconds: number;
  markedTricky?: boolean;
  userNote?: string;
}

export interface DailyPracticeItem {
  question: MathleticsQuestion;
  bucket: "focus" | "review" | "strength";
}

// ─── Helpers ────────────────────────────────────────────────────────────────

export function addDaysToIso(isoDate: string, days: number): string {
  const d = new Date(`${isoDate}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function tierFromScore(score: number): QuantMasteryTier {
  if (score < 40) return "foundation";
  if (score < 65) return "building";
  if (score < 85) return "solid";
  return "strong";
}

export function tierLabel(tier: QuantMasteryTier): string {
  switch (tier) {
    case "foundation":
      return "Needs Foundation";
    case "building":
      return "Building";
    case "solid":
      return "Solid";
    case "strong":
      return "Strong";
  }
}

export function levelLabelFromScore(score: number): QuantLevelLabel {
  if (score < 40) return "Foundation";
  if (score < 58) return "Building";
  if (score < 74) return "Fluent";
  if (score < 88) return "Sharp";
  return "Master";
}

export function shortCategoryName(category: MathleticsCategory): string {
  switch (category) {
    case "Mental Arithmetic & Estimation":
      return "Mental Arithmetic";
    case "Algebra & Patterns":
      return "Algebra & Patterns";
    case "Probability & Odds":
      return "Probability & Odds";
    case "Geometry & Spatial Logic":
      return "Geometry & Spatial";
    case "Number Theory & Puzzles":
      return "Number Theory";
    case "Quantitative Reasoning":
      return "Quant Reasoning";
  }
}

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function pickFromPool(
  category: MathleticsCategory,
  difficulty: MathleticsDifficulty,
  excludeIds: Set<string>
): MathleticsQuestion | null {
  const unseen = MATHLETICS_QUESTIONS.filter(
    (q) => q.category === category && q.difficulty === difficulty && !excludeIds.has(q.id)
  );
  if (unseen.length > 0) {
    return unseen[Math.floor(Math.random() * unseen.length)];
  }
  const anyDiff = MATHLETICS_QUESTIONS.filter(
    (q) => q.category === category && !excludeIds.has(q.id)
  );
  if (anyDiff.length > 0) {
    return anyDiff[Math.floor(Math.random() * anyDiff.length)];
  }
  const fallback = MATHLETICS_QUESTIONS.filter(
    (q) => q.category === category && q.difficulty === difficulty
  );
  if (fallback.length > 0) {
    return fallback[Math.floor(Math.random() * fallback.length)];
  }
  return null;
}

// ─── 1. Adaptive 12-Question Level Check ────────────────────────────────────

/**
 * Round 1 of the 12-question adaptive Level Check:
 * 6 Medium questions (1 per category), shuffled so it feels varied.
 */
export function buildDiagnosticRound1(excludeIds: string[] = []): MathleticsQuestion[] {
  const exclude = new Set(excludeIds);
  const picked: MathleticsQuestion[] = [];

  for (const cat of shuffle(MATHLETICS_CATEGORIES)) {
    const q = pickFromPool(cat, "medium", exclude);
    if (q) {
      picked.push(q);
      exclude.add(q.id);
    }
  }
  return picked;
}

/**
 * Round 2 of the 12-question adaptive Level Check:
 * For each category, serve a Hard question if Round 1 (Medium) was correct,
 * or an Easy question if Round 1 (Medium) was missed.
 */
export function buildDiagnosticRound2(
  round1Results: Array<{ category: MathleticsCategory; isCorrect: boolean }>,
  excludeIds: string[] = []
): MathleticsQuestion[] {
  const exclude = new Set(excludeIds);
  const picked: MathleticsQuestion[] = [];

  for (const item of shuffle(round1Results)) {
    const targetDiff: MathleticsDifficulty = item.isCorrect ? "hard" : "easy";
    const q = pickFromPool(item.category, targetDiff, exclude);
    if (q) {
      picked.push(q);
      exclude.add(q.id);
    }
  }
  return picked;
}

/**
 * Score a completed 12-question adaptive Level Check into a 4-tier profile per category.
 */
export function scoreDiagnosticAssessment(
  answers: QuantAnswerRecord[],
  date: string = todayStr()
): QuantAssessmentSnapshot {
  const categories = {} as Record<MathleticsCategory, QuantCategorySkill>;

  for (const cat of MATHLETICS_CATEGORIES) {
    const catAnswers = answers.filter((a) => a.question.category === cat);
    const medium = catAnswers.find((a) => a.question.difficulty === "medium");
    const hard = catAnswers.find((a) => a.question.difficulty === "hard");
    const easy = catAnswers.find((a) => a.question.difficulty === "easy");

    let score = 50;
    if (medium && hard) {
      score = medium.isCorrect && hard.isCorrect ? 95 : 75;
    } else if (medium && easy) {
      score = easy.isCorrect ? 52 : 25;
    } else if (catAnswers.length > 0) {
      const correctCount = catAnswers.filter((a) => a.isCorrect).length;
      score = Math.round((correctCount / catAnswers.length) * 100);
    }

    const totalSec = catAnswers.reduce((acc, a) => acc + a.timeSpentSeconds, 0);
    const avgSeconds = catAnswers.length > 0 ? Math.round(totalSec / catAnswers.length) : null;

    categories[cat] = {
      category: cat,
      score,
      tier: tierFromScore(score),
      attempted: catAnswers.length,
      correct: catAnswers.filter((a) => a.isCorrect).length,
      avgSeconds,
    };
  }

  const allScores = MATHLETICS_CATEGORIES.map((c) => categories[c].score);
  const overallScore = Math.round(allScores.reduce((a, b) => a + b, 0) / allScores.length);

  return {
    id: uid(),
    date,
    timestamp: Date.now(),
    overallScore,
    levelLabel: levelLabelFromScore(overallScore),
    source: "diagnostic",
    categories,
    questionIds: answers.map((a) => a.question.id),
  };
}

/**
 * Infer a starter Math Profile from a user's past Arena rounds (zero-test shortcut).
 */
export function inferAssessmentFromHistory(
  history: Array<{
    categoryBreakdown: Array<{ category: string; correct: number; total: number }>;
  }>,
  date: string = todayStr()
): QuantAssessmentSnapshot | null {
  if (!history || history.length === 0) return null;

  const totals = new Map<MathleticsCategory, { correct: number; total: number }>();
  for (const cat of MATHLETICS_CATEGORIES) {
    totals.set(cat, { correct: 0, total: 0 });
  }

  for (const round of history) {
    for (const entry of round.categoryBreakdown || []) {
      const cat = entry.category as MathleticsCategory;
      if (totals.has(cat)) {
        const curr = totals.get(cat)!;
        curr.correct += entry.correct || 0;
        curr.total += entry.total || 0;
      }
    }
  }

  const totalAnswered = Array.from(totals.values()).reduce((acc, v) => acc + v.total, 0);
  if (totalAnswered < 5) return null;

  const categories = {} as Record<MathleticsCategory, QuantCategorySkill>;
  for (const cat of MATHLETICS_CATEGORIES) {
    const stat = totals.get(cat)!;
    // Unseen categories default to 55 (neutral building) so known weak areas stand out first
    const score = stat.total > 0 ? Math.round((stat.correct / stat.total) * 100) : 55;
    categories[cat] = {
      category: cat,
      score,
      tier: tierFromScore(score),
      attempted: stat.total,
      correct: stat.correct,
      avgSeconds: null,
    };
  }

  const allScores = MATHLETICS_CATEGORIES.map((c) => categories[c].score);
  const overallScore = Math.round(allScores.reduce((a, b) => a + b, 0) / allScores.length);

  return {
    id: uid(),
    date,
    timestamp: Date.now(),
    overallScore,
    levelLabel: levelLabelFromScore(overallScore),
    source: "history",
    categories,
    questionIds: [],
  };
}

/**
 * Recommend the 2–3 weakest categories to focus on from an assessment or skill map.
 */
export function recommendFocusCategories(
  skills: Partial<Record<MathleticsCategory, QuantCategorySkill>>,
  count = 3
): MathleticsCategory[] {
  const ranked = [...MATHLETICS_CATEGORIES].sort((a, b) => {
    const scoreA = skills[a]?.score ?? 55;
    const scoreB = skills[b]?.score ?? 55;
    return scoreA - scoreB;
  });
  return ranked.slice(0, Math.max(1, Math.min(count, MATHLETICS_CATEGORIES.length)));
}

// ─── 2. Balanced 60 / 25 / 15 Daily Practice Generator ──────────────────────

function chooseDifficultyForTier(tier: QuantMasteryTier): MathleticsDifficulty {
  const r = Math.random();
  switch (tier) {
    case "foundation":
      return r < 0.78 ? "easy" : "medium";
    case "building":
      return r < 0.45 ? "easy" : r < 0.9 ? "medium" : "hard";
    case "solid":
      return r < 0.6 ? "medium" : "hard";
    case "strong":
      return r < 0.3 ? "medium" : "hard";
  }
}

export function buildDailyPracticeQuestions(params: {
  plan: QuantPracticePlan;
  categorySkills: Partial<Record<MathleticsCategory, QuantCategorySkill>>;
  missedQueue: QuantMissedItem[];
  seenIds: string[];
  today?: string;
}): DailyPracticeItem[] {
  const { plan, categorySkills, missedQueue, seenIds } = params;
  const today = params.today ?? todayStr();
  const totalCount = plan.dailyQuestionCount;
  const usedIds = new Set<string>();
  const seenSet = new Set(seenIds);
  const items: DailyPracticeItem[] = [];

  // 1) Review bucket (~25%): due missed or tricky questions
  const maxReview = Math.max(1, Math.round(totalCount * 0.25));
  const dueMissed = missedQueue
    .filter((m) => m.nextReviewDate <= today || m.markedTricky)
    .sort((a, b) => {
      if (a.markedTricky && !b.markedTricky) return -1;
      if (!a.markedTricky && b.markedTricky) return 1;
      return a.nextReviewDate.localeCompare(b.nextReviewDate);
    });

  for (const m of dueMissed) {
    if (items.length >= maxReview) break;
    const q = getMathleticsQuestionById(m.questionId);
    if (q && !usedIds.has(q.id)) {
      items.push({ question: q, bucket: "review" });
      usedIds.add(q.id);
    }
  }

  // 2) Strength / maintenance bucket (~15%): 1-2 questions from non-focus categories
  const nonFocusCategories = MATHLETICS_CATEGORIES.filter(
    (c) => !plan.focusCategories.includes(c)
  );
  const targetStrength =
    nonFocusCategories.length === 0 ? 0 : totalCount >= 10 ? 2 : totalCount >= 7 ? 1 : 0;

  let strengthAdded = 0;
  for (const cat of shuffle(nonFocusCategories)) {
    if (strengthAdded >= targetStrength || items.length >= totalCount) break;
    const tier = categorySkills[cat]?.tier ?? "solid";
    const diff = chooseDifficultyForTier(tier);
    const exclude = new Set([...usedIds, ...seenSet]);
    const q = pickFromPool(cat, diff, exclude) ?? pickFromPool(cat, diff, usedIds);
    if (q) {
      items.push({ question: q, bucket: "strength" });
      usedIds.add(q.id);
      strengthAdded += 1;
    }
  }

  // 3) Focus bucket (remainder ~60%+): weighted round-robin over focus categories
  const focusList =
    plan.focusCategories.length > 0 ? plan.focusCategories : MATHLETICS_CATEGORIES;
  // Sort weakest first so lower-scoring categories get priority when count isn't evenly divisible
  const sortedFocus = [...focusList].sort((a, b) => {
    const scoreA = categorySkills[a]?.score ?? 50;
    const scoreB = categorySkills[b]?.score ?? 50;
    return scoreA - scoreB;
  });

  let idx = 0;
  let guard = 0;
  while (items.length < totalCount && guard < totalCount * 6) {
    guard += 1;
    const cat = sortedFocus[idx % sortedFocus.length];
    idx += 1;
    const tier = categorySkills[cat]?.tier ?? "building";
    const diff = chooseDifficultyForTier(tier);
    const exclude = new Set([...usedIds, ...seenSet]);
    const q = pickFromPool(cat, diff, exclude) ?? pickFromPool(cat, diff, usedIds);
    if (q && !usedIds.has(q.id)) {
      items.push({ question: q, bucket: "focus" });
      usedIds.add(q.id);
    }
  }

  // Interleave so review/strength/focus feel natural
  return shuffle(items);
}

// ─── 3. Mastery & Spaced-Review Updates ─────────────────────────────────────

export function updateSkillsAndMissedQueue(
  current: QuantPlanState,
  answers: QuantAnswerRecord[],
  today: string = todayStr()
): {
  categorySkills: Partial<Record<MathleticsCategory, QuantCategorySkill>>;
  missedQueue: QuantMissedItem[];
} {
  const nextSkills: Partial<Record<MathleticsCategory, QuantCategorySkill>> = {
    ...current.categorySkills,
  };
  const queueMap = new Map<string, QuantMissedItem>();
  for (const item of current.missedQueue || []) {
    queueMap.set(item.questionId, { ...item });
  }

  for (const ans of answers) {
    const cat = ans.question.category;
    const existing = nextSkills[cat];
    const prevScore = existing?.score ?? 55;
    const prevAttempted = existing?.attempted ?? 0;
    const prevCorrect = existing?.correct ?? 0;
    const prevAvg = existing?.avgSeconds ?? null;

    // Gentle rolling update: harder questions move score slightly more when correct,
    // easier questions move score slightly more when missed.
    const diffWeight =
      ans.question.difficulty === "hard"
        ? ans.isCorrect
          ? 9
          : -5
        : ans.question.difficulty === "medium"
        ? ans.isCorrect
          ? 7
          : -7
        : ans.isCorrect
        ? 5
        : -9;

    const updatedScore = Math.max(10, Math.min(100, Math.round(prevScore + diffWeight)));
    const nextAttempted = prevAttempted + 1;
    const nextCorrect = prevCorrect + (ans.isCorrect ? 1 : 0);
    const nextAvg =
      prevAvg === null
        ? Math.round(ans.timeSpentSeconds)
        : Math.round((prevAvg * prevAttempted + ans.timeSpentSeconds) / nextAttempted);

    nextSkills[cat] = {
      category: cat,
      score: updatedScore,
      tier: tierFromScore(updatedScore),
      attempted: nextAttempted,
      correct: nextCorrect,
      avgSeconds: nextAvg,
    };

    // Update missed-question review queue (preserve or attach user's own Feynman note)
    const existingMissed = queueMap.get(ans.question.id);
    const trimmedNote = typeof ans.userNote === "string" ? ans.userNote.trim() : undefined;
    const mergedNote =
      trimmedNote !== undefined
        ? trimmedNote || undefined
        : existingMissed?.userNote;

    if (!ans.isCorrect || ans.markedTricky || Boolean(trimmedNote)) {
      queueMap.set(ans.question.id, {
        questionId: ans.question.id,
        category: cat,
        missedAt: existingMissed?.missedAt ?? today,
        nextReviewDate: !ans.isCorrect
          ? addDaysToIso(today, 2)
          : ans.markedTricky
          ? addDaysToIso(today, 1)
          : existingMissed?.nextReviewDate ?? addDaysToIso(today, 3),
        missCount: (existingMissed?.missCount ?? 0) + (ans.isCorrect ? 0 : 1),
        consecutiveCorrect: ans.isCorrect ? (existingMissed?.consecutiveCorrect ?? 0) : 0,
        markedTricky: Boolean(ans.markedTricky || existingMissed?.markedTricky),
        ...(mergedNote ? { userNote: mergedNote } : {}),
      });
    } else if (existingMissed) {
      const nextStreak = existingMissed.consecutiveCorrect + 1;
      if (nextStreak >= 2 && !existingMissed.userNote) {
        // Mastered after 2 clean reviews — graduate out of queue (keep if user saved a personal note)
        queueMap.delete(ans.question.id);
      } else {
        queueMap.set(ans.question.id, {
          ...existingMissed,
          consecutiveCorrect: nextStreak,
          markedTricky: false,
          nextReviewDate: addDaysToIso(today, nextStreak >= 2 ? 7 : 3),
        });
      }
    }
  }

  // Keep queue bounded to 60 most recent/relevant items
  const nextQueue = Array.from(queueMap.values())
    .sort((a, b) => a.nextReviewDate.localeCompare(b.nextReviewDate))
    .slice(0, 60);

  return { categorySkills: nextSkills, missedQueue: nextQueue };
}

// ─── 4. Push Notification Metadata Token (Zero-Migration Encoding) ──────────

const QUANT_TOKEN_PREFIX = "__quant:";

export interface ParsedQuantPushMeta {
  completedDays: number;
  totalDays: number;
  focusLabel: string;
}

/**
 * Encodes active Quant Practice Plan status into a compact <= 64 char token
 * stored alongside the user's categories in `push_subscriptions.categories`.
 */
export function encodeQuantPlanToken(plan: QuantPracticePlan | null): string | null {
  if (!plan || plan.status !== "active") return null;
  const completed = plan.completedDates.length;
  const focus = plan.focusCategories[0]
    ? shortCategoryName(plan.focusCategories[0])
    : "Mixed Quant";
  const raw = `${QUANT_TOKEN_PREFIX}${completed}/${plan.durationDays}:${focus}`;
  return raw.slice(0, 64);
}

export function parseQuantPlanToken(categories: string[] | null | undefined): ParsedQuantPushMeta | null {
  if (!Array.isArray(categories)) return null;
  const token = categories.find((c) => typeof c === "string" && c.startsWith(QUANT_TOKEN_PREFIX));
  if (!token) return null;
  const rest = token.slice(QUANT_TOKEN_PREFIX.length);
  const colonIdx = rest.indexOf(":");
  if (colonIdx === -1) return null;
  const ratio = rest.slice(0, colonIdx);
  const focusLabel = rest.slice(colonIdx + 1).trim() || "Quant";
  const [doneStr, totalStr] = ratio.split("/");
  const completedDays = Number(doneStr);
  const totalDays = Number(totalStr);
  if (!Number.isFinite(completedDays) || !Number.isFinite(totalDays) || totalDays <= 0) {
    return null;
  }
  return { completedDays, totalDays, focusLabel };
}

export function mergeQuantTokenIntoCategories(
  categories: string[] | undefined,
  plan: QuantPracticePlan | null
): string[] {
  const cleaned = (categories || []).filter((c) => !c.startsWith(QUANT_TOKEN_PREFIX));
  const token = encodeQuantPlanToken(plan);
  return token ? [...cleaned, token] : cleaned;
}
