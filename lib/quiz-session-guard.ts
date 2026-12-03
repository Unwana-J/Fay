"use client";

/**
 * Shared client-side persistence for active quiz/league rounds and one-shot
 * head-to-head challenges. Ensures a hard refresh resumes at the exact next
 * unanswered question with real wall-clock time deducted — never restarting Q1
 * and never resetting the timer.
 */

export interface PersistedAnswerResult {
  questionId: string;
  correct: boolean;
  selected: number;
  points?: number;
}

export interface PersistedLeagueAttempt {
  version: 2;
  leagueCode: string;
  dayNumber: number;
  isBonusRound: boolean;
  bonusBaseScore: number;
  bonusBaseTotal: number;
  bonusBaseDuration: number;
  existingBonusResults: PersistedAnswerResult[];
  startTime: number; // wall-clock epoch ms when round began
  questionStartedAt: number; // wall-clock epoch ms when current question appeared
  timerMode?: "per_question" | "total_drop";
  questionTimerSeconds?: number;
  totalDropSeconds?: number;
  questionIds: string[];
  questionResults: PersistedAnswerResult[];
  totalQuestions: number;
  /** Extra agility/speed points accumulated so far (Mathletics). */
  accumulatedPoints?: number;
}

export interface PersistedSoloAttempt {
  version: 1;
  mode: "trivia" | "mathletics";
  challengeKey?: string | null;
  roundSeed: string;
  reviewMode?: "instant" | "suspense";
  difficulty?: string;
  totalSeconds: number;
  startTime: number;
  questionIds: string[];
  /** Canonical selected index per question slot (null if unanswered, -1 if timed out). */
  answers: Array<number | null>;
  currentIndex: number;
  accumulatedPoints?: number;
}

export interface CompletedChallengeLock {
  challengeKey: string;
  completedAt: number;
  score: number;
  total: number;
  pct: number;
  points?: number;
  answers?: Array<number | null>;
  timeLeft?: number;
}

const MAX_ATTEMPT_AGE_MS = 6 * 60 * 60 * 1000; // 6 hours

export function computeWallClockRemaining(startedAt: number, limitSeconds: number): number {
  if (!startedAt || limitSeconds <= 0) return 0;
  const elapsed = Math.max(0, Math.floor((Date.now() - startedAt) / 1000));
  return Math.max(0, limitSeconds - elapsed);
}

export function savePersistedAttempt<T>(key: string, data: T): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(key, JSON.stringify(data));
  } catch {
    /* ignore quota errors */
  }
}

export function loadPersistedAttempt<T extends { startTime?: number }>(key: string): T | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as T;
    if (!parsed || typeof parsed !== "object") return null;
    if (parsed.startTime && Date.now() - parsed.startTime > MAX_ATTEMPT_AGE_MS) {
      localStorage.removeItem(key);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function clearPersistedAttempt(key: string): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.removeItem(key);
  } catch {
    /* ignore */
  }
}

export function hashChallengeKey(prefix: string, parts: string[]): string {
  const input = `${prefix}:${parts.join(",")}`;
  let h = 2166136261 >>> 0;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return `${prefix}_${(h >>> 0).toString(36)}`;
}

export function lockCompletedChallenge(lock: CompletedChallengeLock): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(`fey_challenge_lock_${lock.challengeKey}`, JSON.stringify(lock));
  } catch {
    /* ignore */
  }
}

export function getCompletedChallengeLock(challengeKey: string): CompletedChallengeLock | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(`fey_challenge_lock_${challengeKey}`);
    if (!raw) return null;
    return JSON.parse(raw) as CompletedChallengeLock;
  } catch {
    return null;
  }
}
