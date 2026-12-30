import type { TriviaQuestion, TriviaDifficulty } from "@/lib/trivia-questions";

export type CustomTriviaTier = "free" | "host_pass";

export interface CustomTriviaCapSpec {
  tier: CustomTriviaTier;
  label: string;
  maxQuestions: number;
  maxDrops: number;
  maxAiGenerations: number;
  maxAiQuestionsPerGen: number;
  maxPlayers: number;
  priceNgn: number;
  priceUsd: number;
}

export const CUSTOM_TRIVIA_CAPS: Record<CustomTriviaTier, CustomTriviaCapSpec> = {
  free: {
    tier: "free",
    label: "Free",
    maxQuestions: 10,
    maxDrops: 1,
    maxAiGenerations: 1,
    maxAiQuestionsPerGen: 5,
    maxPlayers: 15,
    priceNgn: 0,
    priceUsd: 0,
  },
  host_pass: {
    tier: "host_pass",
    label: "Host Pass",
    maxQuestions: 50,
    maxDrops: 10,
    maxAiGenerations: 5,
    maxAiQuestionsPerGen: 15,
    maxPlayers: 100,
    priceNgn: 3000,
    priceUsd: 4,
  },
};

export interface CustomTriviaDraftQuestion {
  id: string;
  question: string;
  options: [string, string, string, string];
  answer: number; // 0..3
  explanation: string;
  difficulty: TriviaDifficulty;
  category: string;
  source?: "manual" | "ai";
}

export function createEmptyCustomQuestion(index: number): CustomTriviaDraftQuestion {
  return {
    id: `cq_${Date.now().toString(36)}_${index}_${Math.random().toString(36).slice(2, 6)}`,
    question: "",
    options: ["", "", "", ""],
    answer: 0,
    explanation: "",
    difficulty: "medium",
    category: "Custom",
    source: "manual",
  };
}

function normalizeDifficulty(value: unknown): TriviaDifficulty {
  if (value === "easy" || value === "medium" || value === "hard") return value;
  return "medium";
}

/**
 * Validates and sanitizes an incoming array of custom trivia questions.
 * Guarantees 4 non-empty options, valid answer index (0..3), and safe string lengths.
 */
export function sanitizeCustomQuestions(
  raw: unknown,
  maxQuestions: number
): { questions: CustomTriviaDraftQuestion[]; errors: string[] } {
  if (!Array.isArray(raw)) {
    return { questions: [], errors: ["Questions must be a list."] };
  }

  const questions: CustomTriviaDraftQuestion[] = [];
  const errors: string[] = [];
  const usedIds = new Set<string>();

  for (let i = 0; i < raw.length && questions.length < maxQuestions; i++) {
    const item = raw[i] as Record<string, unknown> | null;
    if (!item || typeof item !== "object") {
      errors.push(`Question ${i + 1} is malformed.`);
      continue;
    }

    const qText = typeof item.question === "string" ? item.question.trim().slice(0, 260) : "";
    if (qText.length < 4) {
      errors.push(`Question ${i + 1} needs a question prompt.`);
      continue;
    }

    const rawOpts = Array.isArray(item.options) ? item.options : [];
    const cleanedOpts = rawOpts
      .slice(0, 4)
      .map((opt) => (typeof opt === "string" ? opt.trim().slice(0, 120) : ""));

    if (cleanedOpts.length !== 4 || cleanedOpts.some((o) => o.length === 0)) {
      errors.push(`Question ${i + 1} must have 4 non-empty answer choices.`);
      continue;
    }

    const ansIdx = typeof item.answer === "number" ? Math.round(item.answer) : -1;
    if (ansIdx < 0 || ansIdx > 3) {
      errors.push(`Question ${i + 1} must mark one correct answer.`);
      continue;
    }

    const explanation =
      typeof item.explanation === "string" && item.explanation.trim().length > 0
        ? item.explanation.trim().slice(0, 320)
        : `The correct answer is ${cleanedOpts[ansIdx]}.`;

    const rawId = typeof item.id === "string" ? item.id.trim().replace(/[^a-zA-Z0-9_-]/g, "") : "";
    let id = rawId.startsWith("cq_") && rawId.length <= 48 ? rawId : `cq_${i + 1}_${Math.random().toString(36).slice(2, 7)}`;
    while (usedIds.has(id)) {
      id = `cq_${i + 1}_${Math.random().toString(36).slice(2, 7)}`;
    }
    usedIds.add(id);

    const category =
      typeof item.category === "string" && item.category.trim().length > 0
        ? item.category.trim().slice(0, 40)
        : "Custom";

    questions.push({
      id,
      question: qText,
      options: cleanedOpts as [string, string, string, string],
      answer: ansIdx,
      explanation,
      difficulty: normalizeDifficulty(item.difficulty),
      category,
      source: item.source === "ai" ? "ai" : "manual",
    });
  }

  return { questions, errors };
}

/**
 * Splits a list of custom question IDs evenly across `dropsCount` daily drops (`day_1..day_N`).
 */
export function buildCustomDailySeedMap(
  questionIds: string[],
  dropsCount: number
): Record<string, string[]> {
  const safeDrops = Math.max(1, Math.min(dropsCount, questionIds.length));
  const map: Record<string, string[]> = {};
  const baseSize = Math.floor(questionIds.length / safeDrops);
  const remainder = questionIds.length % safeDrops;

  let cursor = 0;
  for (let d = 1; d <= safeDrops; d++) {
    const count = baseSize + (d <= remainder ? 1 : 0);
    map[`day_${d}`] = questionIds.slice(cursor, cursor + count);
    cursor += count;
  }
  return map;
}

/**
 * Extracts custom questions stored inside a league's `dailySeedMap._customQuestions`
 * and adapts them to the canonical `TriviaQuestion` shape used by `LeagueArenaClient`.
 */
export function getCustomQuestionsFromSeedMap(
  seedMap?: Record<string, unknown> | null
): TriviaQuestion[] {
  const raw = seedMap?._customQuestions;
  if (!Array.isArray(raw)) return [];
  const out: TriviaQuestion[] = [];
  for (const item of raw as Array<Record<string, unknown>>) {
    if (!item || typeof item.id !== "string" || typeof item.question !== "string") continue;
    if (!Array.isArray(item.options) || item.options.length !== 4) continue;
    const answer = typeof item.answer === "number" ? item.answer : 0;
    out.push({
      id: item.id,
      category: (typeof item.category === "string" && item.category ? item.category : "General Knowledge") as TriviaQuestion["category"],
      difficulty: normalizeDifficulty(item.difficulty),
      question: item.question,
      options: item.options as [string, string, string, string],
      answer: Math.min(3, Math.max(0, answer)),
      explanation: typeof item.explanation === "string" ? item.explanation : "",
    });
  }
  return out;
}

export function isCustomSeedMap(seedMap?: Record<string, unknown> | null): boolean {
  return Boolean(seedMap?._isCustom) || getCustomQuestionsFromSeedMap(seedMap).length > 0;
}

export function getCustomMaxPlayers(seedMap?: Record<string, unknown> | null): number | null {
  const raw = seedMap?._maxPlayers;
  if (typeof raw === "number" && Number.isFinite(raw) && raw > 0) return raw;
  return isCustomSeedMap(seedMap) ? CUSTOM_TRIVIA_CAPS.free.maxPlayers : null;
}
