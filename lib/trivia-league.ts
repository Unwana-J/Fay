import { TRIVIA_QUESTIONS, type TriviaQuestion, type TriviaCategory, type TriviaDifficulty } from "@/lib/trivia-questions";
import { isAnswerAccepted } from "@/lib/trivia-answer-overrides";
import { getCustomQuestionsFromSeedMap, type CustomTriviaTier } from "@/lib/custom-trivia";
import { daysBetween, todayStr } from "@/lib/utils";

export interface FriendshipLeague {
  id?: string;
  code: string;
  title: string;
  creatorName: string;
  creatorId: string;
  durationDays: number; // 3, 5, 7, 14
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  questionsPerDay: number; // 5 or 10
  difficulty: string; // "mixed" | "easy" | "medium" | "hard"
  category: string; // "all" | TriviaCategory
  dailySeedMap: Record<string, string[]>; // { "day_1": ["h001", ...], "day_2": [...] }
  createdAt?: string;
  attemptPolicy?: "flexible" | "strict" | "unlimited" | "host_controlled";
  unlockedUpToDay?: number; // up to which day the host has unlocked for everyone (default 1)
  allowHostExtraQuizzes?: boolean;
  allowUnlimitedDrops?: boolean;
  timerMode?: "per_question" | "total_bank";
  questionTimerSeconds?: number; // e.g. 10, 15, 25, 40
  totalDropSeconds?: number; // e.g. 150 (2m 30s) or 300 (5m)
  isClosed?: boolean;
  closedAt?: string | null;
  closedUpdatedAt?: string | null;
  isCustom?: boolean;
  customTier?: CustomTriviaTier;
  maxPlayers?: number;
}

export interface LeagueDailyScore {
  id?: string;
  leagueCode: string;
  userId: string;
  username: string;
  avatar: string;
  dayNumber: number; // 1-indexed
  date: string; // YYYY-MM-DD
  score: number; // correct count
  totalQuestions: number;
  points: number; // score * 100 + speed bonus
  durationSeconds: number;
  questionResults?: Array<{ questionId: string; correct: boolean; selected: number }>;
  createdAt?: string;
}

export interface LeagueLeaderboardEntry {
  userId: string;
  username: string;
  avatar: string;
  totalPoints: number;
  totalCorrect: number;
  totalQuestions: number;
  daysCompleted: number;
  completedToday: boolean;
  todayScore?: number;
  todayPoints?: number;
  rank: number;
  dailyBreakdown: Record<
    number,
    {
      score: number;
      points: number;
      totalQuestions?: number;
      durationSeconds?: number;
      date: string;
    }
  >;
}

/**
 * Deterministic PRNG based on string seed.
 */
function createSeededRandom(seedStr: string) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < seedStr.length; i++) {
    h = Math.imul(h ^ seedStr.charCodeAt(i), 16777619);
  }
  return function () {
    h += 0x6d2b79f5;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Generate distinct question IDs for each day of a multi-day league.
 * Deterministically keyed by seedKey (code) so all players get identical questions on identical days.
 */
export function generateDailyLeagueQuestions(
  durationDays: number,
  questionsPerDay: number,
  difficulty: string = "mixed",
  category: string = "all",
  seedKey?: string
): Record<string, string[]> {
  let pool = [...TRIVIA_QUESTIONS];

  if (category !== "all") {
    const catPool = pool.filter((q) => q.category.toLowerCase() === category.toLowerCase());
    if (catPool.length > 0) {
      pool = catPool;
    }
  }

  if (difficulty !== "mixed") {
    const diffPool = pool.filter((q) => q.difficulty === difficulty);
    if (diffPool.length > 0) {
      pool = diffPool;
    }
  }

  // Deterministic shuffle keyed by seedKey (league code)
  const rng = seedKey ? createSeededRandom(seedKey) : Math.random;
  const shuffled = [...pool].sort(() => rng() - 0.5);

  const dailyMap: Record<string, string[]> = {};
  for (let day = 1; day <= durationDays; day++) {
    const dayQuestions: string[] = [];
    for (let q = 0; q < questionsPerDay; q++) {
      // Modulo wrap-around guarantees every single question in the pool is exhausted before cycling
      const index = ((day - 1) * questionsPerDay + q) % shuffled.length;
      dayQuestions.push(shuffled[index].id);
    }
    dailyMap[`day_${day}`] = dayQuestions;
  }

  return dailyMap;
}

/**
 * Calculate the current status and day number of a league.
 */
export function getLeagueStatus(
  startDate: string,
  durationDays: number,
  currentDateStr: string = todayStr()
): {
  dayNumber: number;
  elapsedDays: number;
  totalDrops: number;
  isUpcoming: boolean;
  isActive: boolean;
  isCompleted: boolean;
  daysRemaining: number;
} {
  const daysDiff = daysBetween(startDate, currentDateStr);
  const totalDrops = Math.max(1, durationDays || 1);

  if (daysDiff < 0) {
    return {
      dayNumber: 0,
      elapsedDays: 0,
      totalDrops,
      isUpcoming: true,
      isActive: false,
      isCompleted: false,
      daysRemaining: totalDrops,
    };
  }

  const elapsedDays = daysDiff + 1;

  if (elapsedDays > totalDrops) {
    return {
      dayNumber: totalDrops,
      elapsedDays,
      totalDrops,
      isUpcoming: false,
      isActive: false,
      isCompleted: true,
      daysRemaining: 0,
    };
  }

  return {
    dayNumber: elapsedDays,
    elapsedDays,
    totalDrops,
    isUpcoming: false,
    isActive: true,
    isCompleted: false,
    daysRemaining: totalDrops - elapsedDays,
  };
}

/**
 * Calculate points for a daily round:
 * 100 points per correct answer + speed multiplier based on average time per question.
 */
export function calculateLeaguePoints(
  score: number,
  totalQuestions: number,
  durationSeconds: number
): number {
  if (score <= 0) return 0;
  const basePoints = score * 100;
  const avgSeconds = durationSeconds / (totalQuestions || 1);

  // Speed bonus: up to 50 extra points per correct question if answered swiftly under 8 seconds
  let speedMultiplier = 0;
  if (avgSeconds <= 4) {
    speedMultiplier = 50;
  } else if (avgSeconds <= 8) {
    speedMultiplier = 30;
  } else if (avgSeconds <= 12) {
    speedMultiplier = 15;
  }

  return basePoints + (score * speedMultiplier);
}

const QUESTION_ANSWER_MAP = new Map<string, number>(
  TRIVIA_QUESTIONS.map((q) => [q.id, q.answer])
);

/**
 * Reconcile a score record's questionResults against canonical TRIVIA_QUESTIONS answers
 * and any accepted answer contests (overrides), so answer-key fixes (such as p107)
 * automatically credit players who chose the right option without penalizing existing scores.
 */
export function normalizeLeagueScoreRow(s: LeagueDailyScore): LeagueDailyScore {
  if (!s || !Array.isArray(s.questionResults) || s.questionResults.length === 0) {
    return s;
  }

  let upgradedCount = 0;
  const updatedResults = s.questionResults.map((r) => {
    if (!r || typeof r.questionId !== "string" || r.correct) return r;
    const canonicalAnswer = QUESTION_ANSWER_MAP.get(r.questionId);
    if (canonicalAnswer === undefined) return r;
    if (isAnswerAccepted({ id: r.questionId, answer: canonicalAnswer }, r.selected)) {
      upgradedCount++;
      return { ...r, correct: true };
    }
    return r;
  });

  if (upgradedCount === 0) {
    return s;
  }

  const totalTrue = updatedResults.filter((r) => r && r.correct).length;
  const newScore = Math.max(Number(s.score) || 0, totalTrue, (Number(s.score) || 0) + upgradedCount);
  const totalQ = Number(s.totalQuestions) || updatedResults.length || 5;
  const cappedScore = Math.min(newScore, totalQ);
  const newPoints = Math.max(
    Number(s.points) || 0,
    calculateLeaguePoints(cappedScore, totalQ, Number(s.durationSeconds) || 30)
  );

  return {
    ...s,
    score: cappedScore,
    points: newPoints,
    questionResults: updatedResults,
  };
}

/**
 * Aggregate individual score rows into a ranked leaderboard.
 * Deduplicates multiple scores by scholar username and ensures each tournament day
 * is only counted once per scholar (taking their best attempt if duplicates exist).
 */
export function aggregateLeagueLeaderboard(
  scores: LeagueDailyScore[],
  currentDayNumber: number
): LeagueLeaderboardEntry[] {
  const playerMap = new Map<string, LeagueLeaderboardEntry>();

  for (const rawScore of scores) {
    if (!rawScore || rawScore.dayNumber <= 0 || rawScore.username === "__LEAGUE_SYNC__" || String(rawScore.userId || "").startsWith("__league_sync_")) {
      continue;
    }
    const s = normalizeLeagueScoreRow(rawScore);
    const rawName = (s.username || "").trim();
    // Normalize scholar key by username first, falling back to userId
    const key = rawName ? rawName.toLowerCase() : (s.userId || "scholar").trim().toLowerCase();

    let entry = playerMap.get(key);
    if (!entry) {
      entry = {
        userId: s.userId || key,
        username: rawName || s.userId || "Scholar",
        avatar: s.avatar || "/avatars/avatar-scholar.svg",
        totalPoints: 0,
        totalCorrect: 0,
        totalQuestions: 0,
        daysCompleted: 0,
        completedToday: false,
        rank: 0,
        dailyBreakdown: {},
      };
      playerMap.set(key, entry);
    } else {
      // Retain preferred avatar if available
      if ((!entry.avatar || entry.avatar === "/avatars/avatar-scholar.svg") && s.avatar && s.avatar !== "/avatars/avatar-scholar.svg") {
        entry.avatar = s.avatar;
      }
      if (s.userId && (!entry.userId || s.userId.length > entry.userId.length)) {
        entry.userId = s.userId;
      }
    }

    // Deduplicate by dayNumber - retain the best attempt for each day
    const existingDay = entry.dailyBreakdown[s.dayNumber];
    if (!existingDay) {
      entry.dailyBreakdown[s.dayNumber] = {
        score: s.score,
        points: s.points,
        totalQuestions: s.totalQuestions || 5,
        durationSeconds: s.durationSeconds,
        date: s.date,
      };
    } else if (
      (s.totalQuestions || 0) > (existingDay.totalQuestions || 0) ||
      s.points > existingDay.points ||
      (s.points === existingDay.points && s.score > existingDay.score)
    ) {
      entry.dailyBreakdown[s.dayNumber] = {
        score: s.score,
        points: s.points,
        totalQuestions: s.totalQuestions || existingDay.totalQuestions,
        durationSeconds: s.durationSeconds || existingDay.durationSeconds,
        date: s.date,
      };
    }
  }

  // Calculate cumulative stats strictly from distinct daily entries
  for (const entry of playerMap.values()) {
    const dailyEntries = Object.entries(entry.dailyBreakdown);
    entry.daysCompleted = dailyEntries.length;
    entry.totalPoints = dailyEntries.reduce((sum, [, d]) => sum + d.points, 0);
    entry.totalCorrect = dailyEntries.reduce((sum, [, d]) => sum + d.score, 0);
    entry.totalQuestions = dailyEntries.reduce((sum, [, d]) => sum + (d.totalQuestions || 0), 0);

    const todayRecord = entry.dailyBreakdown[currentDayNumber];
    if (todayRecord) {
      entry.completedToday = true;
      entry.todayScore = todayRecord.score;
      entry.todayPoints = todayRecord.points;
    } else {
      entry.completedToday = false;
    }
  }

  const entries = Array.from(playerMap.values());

  // Sort by Total Points DESC, then Total Correct DESC, then daysCompleted DESC
  entries.sort((a, b) => {
    if (b.totalPoints !== a.totalPoints) return b.totalPoints - a.totalPoints;
    if (b.totalCorrect !== a.totalCorrect) return b.totalCorrect - a.totalCorrect;
    return b.daysCompleted - a.daysCompleted;
  });

  // Assign ranks
  entries.forEach((e, idx) => {
    e.rank = idx + 1;
  });

  return entries;
}

/**
 * Intelligently merge two FriendshipLeague states (e.g. server vs localStorage),
 * preserving the highest unlockedUpToDay, longest durationDays, unlimited policy,
 * and longest question arrays per day (so bonus questions or unlocked drops are never overwritten).
 */
export function mergeLeagueState(
  base: FriendshipLeague,
  incoming?: Partial<FriendshipLeague> | null
): FriendshipLeague {
  if (!incoming) return base;

  const baseSeed: Record<string, any> = { ...(base.dailySeedMap || {}) };
  const incSeed: Record<string, any> = { ...(incoming.dailySeedMap || {}) };

  // If `base` is a synthetic server fallback (e.g. local dev or unsynced league)
  // and `incoming` is a real saved league, let `incoming` win completely so
  // title, creatorName, durationDays, questionsPerDay, and custom questions are never clobbered.
  const baseIsFallback = Boolean(baseSeed._isFallback) || base.creatorId === "creator";
  const incIsReal =
    Boolean(incoming.code) &&
    !incSeed._isFallback &&
    (Boolean(incoming.isCustom) || Boolean(incSeed._isCustom) || incoming.creatorId !== "creator");

  if (baseIsFallback && incIsReal) {
    return {
      ...base,
      ...incoming,
      dailySeedMap: incSeed as FriendshipLeague["dailySeedMap"],
      isCustom: Boolean(incoming.isCustom || incSeed._isCustom),
      customTier: incoming.customTier || incSeed._customTier || undefined,
      maxPlayers:
        typeof incoming.maxPlayers === "number"
          ? incoming.maxPlayers
          : typeof incSeed._maxPlayers === "number"
          ? incSeed._maxPlayers
          : undefined,
    };
  }

  const mergedSeed: Record<string, any> = { ...baseSeed, ...incSeed };

  // For each day_X key, keep whichever question list is longer (preserves +3/+5 bonus questions)
  const allKeys = new Set([...Object.keys(baseSeed), ...Object.keys(incSeed)]);
  for (const key of allKeys) {
    if (key.startsWith("day_")) {
      const a = Array.isArray(baseSeed[key]) ? baseSeed[key] : [];
      const b = Array.isArray(incSeed[key]) ? incSeed[key] : [];
      mergedSeed[key] = b.length >= a.length ? b : a;
    }
  }

  const isCustomLeague = Boolean(base.isCustom || incoming.isCustom || mergedSeed._isCustom);
  const maxDuration = isCustomLeague
    ? Number(incoming.durationDays) || Number(base.durationDays) || 1
    : Math.max(Number(base.durationDays) || 5, Number(incoming.durationDays) || 5);
  const maxUnlocked = Math.max(
    Number(base.unlockedUpToDay) || 1,
    Number(incoming.unlockedUpToDay) || 1,
    Number(baseSeed._unlockedUpToDay) || 1,
    Number(incSeed._unlockedUpToDay) || 1
  );

  const policy =
    base.attemptPolicy === "unlimited" ||
    incoming.attemptPolicy === "unlimited" ||
    baseSeed._policy === "unlimited" ||
    incSeed._policy === "unlimited"
      ? "unlimited"
      : incoming.attemptPolicy || base.attemptPolicy || incSeed._policy || baseSeed._policy || "flexible";

  mergedSeed._unlockedUpToDay = maxUnlocked;
  mergedSeed._policy = policy;

  const baseClosed: boolean | undefined =
    typeof base.isClosed === "boolean"
      ? base.isClosed
      : typeof baseSeed._closed === "boolean"
      ? baseSeed._closed
      : undefined;
  const incClosed: boolean | undefined =
    typeof incoming.isClosed === "boolean"
      ? incoming.isClosed
      : typeof incSeed._closed === "boolean"
      ? incSeed._closed
      : undefined;

  const baseClosedUpdatedAt = base.closedUpdatedAt || baseSeed._closedUpdatedAt || null;
  const incClosedUpdatedAt = incoming.closedUpdatedAt || incSeed._closedUpdatedAt || null;

  let resolvedClosed = false;
  let resolvedClosedAt: string | null = null;
  let resolvedClosedUpdatedAt: string | null = null;

  if (baseClosedUpdatedAt && incClosedUpdatedAt) {
    const baseMs = Date.parse(baseClosedUpdatedAt) || 0;
    const incMs = Date.parse(incClosedUpdatedAt) || 0;
    if (incMs >= baseMs) {
      resolvedClosed = Boolean(incClosed);
      resolvedClosedAt = resolvedClosed ? (incoming.closedAt ?? incSeed._closedAt ?? base.closedAt ?? null) : null;
      resolvedClosedUpdatedAt = incClosedUpdatedAt;
    } else {
      resolvedClosed = Boolean(baseClosed);
      resolvedClosedAt = resolvedClosed ? (base.closedAt ?? baseSeed._closedAt ?? null) : null;
      resolvedClosedUpdatedAt = baseClosedUpdatedAt;
    }
  } else if (incClosedUpdatedAt) {
    resolvedClosed = Boolean(incClosed);
    resolvedClosedAt = resolvedClosed ? (incoming.closedAt ?? incSeed._closedAt ?? null) : null;
    resolvedClosedUpdatedAt = incClosedUpdatedAt;
  } else if (baseClosedUpdatedAt) {
    resolvedClosed = Boolean(baseClosed);
    resolvedClosedAt = resolvedClosed ? (base.closedAt ?? baseSeed._closedAt ?? null) : null;
    resolvedClosedUpdatedAt = baseClosedUpdatedAt;
  } else if (typeof incClosed === "boolean") {
    resolvedClosed = incClosed;
    resolvedClosedAt = resolvedClosed ? (incoming.closedAt ?? incSeed._closedAt ?? base.closedAt ?? null) : null;
  } else if (typeof baseClosed === "boolean") {
    resolvedClosed = baseClosed;
    resolvedClosedAt = resolvedClosed ? (base.closedAt ?? baseSeed._closedAt ?? null) : null;
  }

  mergedSeed._closed = resolvedClosed;
  mergedSeed._closedAt = resolvedClosedAt;
  if (resolvedClosedUpdatedAt) {
    mergedSeed._closedUpdatedAt = resolvedClosedUpdatedAt;
  }

  return {
    ...base,
    ...incoming,
    code: base.code || incoming.code || "LEAGUE",
    title: base.title || incoming.title || "Friendship League",
    creatorName: base.creatorName || incoming.creatorName || "Scholar",
    creatorId: base.creatorId || incoming.creatorId || "creator",
    durationDays: maxDuration,
    unlockedUpToDay: maxUnlocked,
    attemptPolicy: policy,
    isClosed: resolvedClosed,
    closedAt: resolvedClosedAt,
    closedUpdatedAt: resolvedClosedUpdatedAt,
    dailySeedMap: mergedSeed,
  };
}

/**
 * Hydrate a league object and extract clean player scores from raw database `league_scores` rows.
 * Also applies any `__LEAGUE_SYNC__` state-sync rows (used when Supabase RLS blocks direct UPDATE on `friendship_leagues`)
 * and ensures `unlockedUpToDay` is at least the highest scored day or current calendar day for Daily (24h) leagues.
 */
export function hydrateLeagueFromScoreRows(
  baseLeague: FriendshipLeague,
  rawRows: any[]
): { league: FriendshipLeague; scores: LeagueDailyScore[] } {
  let updatedLeague = { ...baseLeague };
  const playerScores: LeagueDailyScore[] = [];
  let maxScoredDay = 1;

  for (const row of rawRows || []) {
    const isSyncRow =
      row.day_number <= 0 ||
      row.username === "__LEAGUE_SYNC__" ||
      String(row.user_id || "").startsWith("__league_sync_");

    if (isSyncRow) {
      const metaList = Array.isArray(row.question_results) ? row.question_results : [row.question_results];
      const meta = metaList.find(
        (m: any) =>
          m &&
          (m._syncMeta ||
            m.unlockedUpToDay ||
            m.dailySeedMap ||
            m.durationDays ||
            typeof m.isClosed === "boolean")
      );
      if (meta) {
        const metaClosed =
          typeof meta.isClosed === "boolean"
            ? meta.isClosed
            : typeof meta.dailySeedMap?._closed === "boolean"
            ? meta.dailySeedMap._closed
            : undefined;
        const metaClosedUpdatedAt =
          meta.closedUpdatedAt ||
          meta.dailySeedMap?._closedUpdatedAt ||
          (typeof metaClosed === "boolean" ? row.created_at || null : undefined);
        const metaClosedAt =
          meta.closedAt !== undefined
            ? meta.closedAt
            : meta.dailySeedMap?._closedAt !== undefined
            ? meta.dailySeedMap._closedAt
            : metaClosed
            ? row.created_at || null
            : null;

        updatedLeague = mergeLeagueState(updatedLeague, {
          unlockedUpToDay: Number(meta.unlockedUpToDay || row.score || updatedLeague.unlockedUpToDay || 1),
          durationDays: Number(meta.durationDays || row.total_questions || updatedLeague.durationDays || 5),
          attemptPolicy: meta.attemptPolicy || updatedLeague.attemptPolicy,
          dailySeedMap: meta.dailySeedMap || updatedLeague.dailySeedMap,
          ...(typeof metaClosed === "boolean"
            ? {
                isClosed: metaClosed,
                closedAt: metaClosed ? metaClosedAt : null,
                closedUpdatedAt: metaClosedUpdatedAt,
              }
            : {}),
        });
      } else if (row.score > 0) {
        updatedLeague = mergeLeagueState(updatedLeague, {
          unlockedUpToDay: Number(row.score),
          durationDays: Number(row.total_questions || updatedLeague.durationDays),
        });
      }
      continue;
    }

    const dayNum = Number(row.day_number) || 1;
    if (dayNum > maxScoredDay) {
      maxScoredDay = dayNum;
    }

    playerScores.push(
      normalizeLeagueScoreRow({
        id: row.id,
        leagueCode: row.league_code,
        userId: row.user_id,
        username: row.username,
        avatar: row.avatar,
        dayNumber: dayNum,
        date: row.date,
        score: row.score,
        totalQuestions: row.total_questions,
        points: row.points,
        durationSeconds: row.duration_seconds,
        questionResults: row.question_results || [],
        createdAt: row.created_at,
      })
    );
  }

  const status = getLeagueStatus(updatedLeague.startDate, updatedLeague.durationDays);
  const currentUnlocked = Number(
    updatedLeague.unlockedUpToDay ||
    (updatedLeague.dailySeedMap as any)?._unlockedUpToDay ||
    1
  );

  let effectiveUnlocked = Math.max(currentUnlocked, maxScoredDay);
  if (updatedLeague.attemptPolicy === "strict") {
    // Daily (24h) automatically unlocks each calendar day up to status.dayNumber
    effectiveUnlocked = Math.max(effectiveUnlocked, status.dayNumber);
  } else if (updatedLeague.attemptPolicy === "flexible" || updatedLeague.attemptPolicy === "unlimited") {
    effectiveUnlocked = Math.max(effectiveUnlocked, updatedLeague.durationDays);
  }

  updatedLeague.unlockedUpToDay = effectiveUnlocked;
  if (updatedLeague.dailySeedMap) {
    (updatedLeague.dailySeedMap as any)._unlockedUpToDay = effectiveUnlocked;
  }

  return {
    league: updatedLeague,
    scores: playerScores,
  };
}

/**
 * Get the full question objects for a given day in the league.
 */
export function getQuestionsForLeagueDay(
  league: FriendshipLeague,
  dayNumber: number
): TriviaQuestion[] {
  const customQuestions = getCustomQuestionsFromSeedMap(
    league.dailySeedMap as Record<string, unknown> | undefined
  );

  let qIds = league.dailySeedMap?.[`day_${dayNumber}`];

  // For custom leagues, never fall back to random built-in questions
  if (customQuestions.length > 0) {
    const customMap = new Map(customQuestions.map((q) => [q.id, q]));
    const resolved: TriviaQuestion[] = [];
    if (Array.isArray(qIds) && qIds.length > 0) {
      for (const id of qIds) {
        const q = customMap.get(id);
        if (q) resolved.push(q);
      }
    }
    return resolved.length > 0 ? resolved : dayNumber === 1 ? customQuestions : [];
  }

  // If questions for this day are not yet in the seed map (e.g. extra drops added on the fly),
  // generate deterministic questions from the league-wide sequence to prevent duplicate recycling
  if (!qIds || qIds.length === 0) {
    const seed = league.code || "LEAGUE";
    const generatedMap = generateDailyLeagueQuestions(
      dayNumber,
      league.questionsPerDay || 5,
      league.difficulty || "mixed",
      league.category || "all",
      seed
    );
    qIds = generatedMap[`day_${dayNumber}`] || [];
    if (league.dailySeedMap) {
      league.dailySeedMap[`day_${dayNumber}`] = qIds;
    }
  }

  const qMap = new Map(TRIVIA_QUESTIONS.map((q) => [q.id, q]));
  const questions: TriviaQuestion[] = [];

  for (const id of qIds) {
    const q = qMap.get(id);
    if (q) questions.push(q);
  }

  return questions;
}

/**
 * Retrieve codes of leagues deleted or removed on this client.
 */
export function getDeletedLocalLeagues(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem("fey_deleted_leagues");
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

/**
 * Record a league as deleted on this client so cloud fetches do not resurrect it.
 */
export function markLocalLeagueDeleted(code: string) {
  if (typeof window === "undefined" || !code) return;
  try {
    const clean = code.toUpperCase();
    const list = getDeletedLocalLeagues();
    if (!list.includes(clean)) {
      localStorage.setItem("fey_deleted_leagues", JSON.stringify([...list, clean].slice(-100)));
    }
  } catch {}
}

/**
 * Unmark a league as deleted (e.g. when explicitly joined or re-created).
 */
export function unmarkLocalLeagueDeleted(code: string) {
  if (typeof window === "undefined" || !code) return;
  try {
    const clean = code.toUpperCase();
    const list = getDeletedLocalLeagues().filter((c) => c !== clean);
    localStorage.setItem("fey_deleted_leagues", JSON.stringify(list));
  } catch {}
}

/**
 * Retrieve all leagues saved in this browser's localStorage.
 * Checks direct fey_league_* keys and fey_recent_leagues for full persistence.
 * Filters out any leagues that were deleted locally.
 */
export function getAllLocalLeagues(): FriendshipLeague[] {
  if (typeof window === "undefined") return [];
  try {
    const codeMap = new Map<string, FriendshipLeague>();
    const deletedList = getDeletedLocalLeagues();

    // 1. Scan direct fey_league_* entries in localStorage
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && key.startsWith("fey_league_") && !key.startsWith("fey_league_scores_")) {
        try {
          const raw = localStorage.getItem(key);
          if (raw) {
            const parsed = JSON.parse(raw);
            if (parsed && parsed.code) {
              const upper = parsed.code.toUpperCase();
              if (!deletedList.includes(upper)) {
                codeMap.set(upper, parsed);
              }
            }
          }
        } catch {}
      }
    }

    // 2. Also check fey_recent_leagues
    const raw = localStorage.getItem("fey_recent_leagues");
    if (raw) {
      try {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          for (const item of parsed) {
            const rawCode = typeof item === "string" ? item : item?.code;
            const code = rawCode ? rawCode.toUpperCase() : null;
            if (code && !deletedList.includes(code) && !codeMap.has(code)) {
              const leagueRaw = localStorage.getItem(`fey_league_${code}`);
              if (leagueRaw) {
                try {
                  const leagueObj = JSON.parse(leagueRaw);
                  if (leagueObj && leagueObj.code) {
                    codeMap.set(code, leagueObj);
                  }
                } catch {}
              } else if (typeof item === "object" && item.title) {
                codeMap.set(code, item as FriendshipLeague);
              }
            }
          }
        }
      } catch {}
    }

    return Array.from(codeMap.values()).sort((a, b) => {
      const aTs = (a.createdAt ? Date.parse(a.createdAt) : NaN) || (a.startDate ? Date.parse(a.startDate) : 0) || 0;
      const bTs = (b.createdAt ? Date.parse(b.createdAt) : NaN) || (b.startDate ? Date.parse(b.startDate) : 0) || 0;
      return bTs - aTs;
    });
  } catch {
    return [];
  }
}

/**
 * Persist league locally.
 * If force is false and the league has been marked deleted, it will be skipped.
 */
export function saveLocalLeague(league: FriendshipLeague, force: boolean = false) {
  if (typeof window === "undefined" || !league?.code) return;
  try {
    const code = league.code.toUpperCase();
    if (!force) {
      const deletedList = getDeletedLocalLeagues();
      if (deletedList.includes(code)) return;
    } else {
      unmarkLocalLeagueDeleted(code);
    }

    localStorage.setItem(`fey_league_${code}`, JSON.stringify(league));
    const recentRaw = localStorage.getItem("fey_recent_leagues");
    const recent: any[] = recentRaw ? JSON.parse(recentRaw) : [];
    const cleanList = recent.map((item) => (typeof item === "string" ? item.toUpperCase() : item?.code?.toUpperCase())).filter(Boolean);
    if (!cleanList.includes(code)) {
      localStorage.setItem("fey_recent_leagues", JSON.stringify([code, ...cleanList].slice(0, 20)));
    }
  } catch {}
}

/**
 * Build a robust share URL with complete parameters so any team member
 * opening the link will see the complete arena even if not yet saved on their device.
 */
export function getLeagueShareUrl(league: FriendshipLeague): string {
  const origin = typeof window !== "undefined" ? window.location.origin : "https://fey.lokinlabs.com.ng";
  const params = new URLSearchParams({
    t: league.title || "Friendship League",
    c: league.creatorName || "Scholar",
    d: String(league.durationDays || 5),
    q: String(league.questionsPerDay || 5),
    cat: league.category || "all",
    diff: league.difficulty || "mixed",
  });
  if (league.attemptPolicy) {
    params.set("pol", league.attemptPolicy);
  }
  if (league.timerMode) {
    params.set("tmode", league.timerMode);
  }
  if (league.questionTimerSeconds) {
    params.set("tim", String(league.questionTimerSeconds));
  }
  if (league.totalDropSeconds) {
    params.set("tot", String(league.totalDropSeconds));
  }
  if (league.unlockedUpToDay) {
    params.set("u", String(league.unlockedUpToDay));
  }
  return `${origin}/games/trivia/league/${league.code.toUpperCase()}?${params.toString()}`;
}

/**
 * Remove league from local storage and record in deleted list.
 */
export function removeLocalLeague(code: string) {
  if (typeof window === "undefined" || !code) return;
  try {
    const cleanCode = code.toUpperCase();
    markLocalLeagueDeleted(cleanCode);
    localStorage.removeItem(`fey_league_${cleanCode}`);
    localStorage.removeItem(`fey_league_scores_${cleanCode}`);
    const recentRaw = localStorage.getItem("fey_recent_leagues");
    if (recentRaw) {
      const recent: any[] = JSON.parse(recentRaw);
      const filtered = recent.filter((item) => {
        const itemCode = typeof item === "string" ? item.toUpperCase() : item?.code?.toUpperCase();
        return itemCode !== cleanCode;
      });
      localStorage.setItem("fey_recent_leagues", JSON.stringify(filtered));
    }
  } catch {}
}

/**
 * Retrieve stored scores for a league from localStorage.
 */
export function getLocalLeagueScores(code: string): LeagueDailyScore[] {
  if (typeof window === "undefined" || !code) return [];
  try {
    const raw = localStorage.getItem(`fey_league_scores_${code.toUpperCase()}`);
    const parsed: LeagueDailyScore[] = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.map(normalizeLeagueScoreRow) : [];
  } catch {
    return [];
  }
}

/**
 * Merge and persist cloud/local scores for a league in localStorage so
 * History and Concluded views have up-to-date final standings offline too.
 */
export function saveLocalLeagueScores(code: string, incomingScores: LeagueDailyScore[]) {
  if (typeof window === "undefined" || !code || !Array.isArray(incomingScores)) return;
  try {
    const cleanCode = code.toUpperCase();
    const existing = getLocalLeagueScores(cleanCode);
    const merged = new Map<string, LeagueDailyScore>();

    const keyFor = (s: LeagueDailyScore) =>
      `${(s.username || s.userId || "anon").trim().toLowerCase()}__${s.dayNumber}`;

    for (const row of existing) {
      const norm = normalizeLeagueScoreRow(row);
      merged.set(keyFor(norm), norm);
    }

    for (const row of incomingScores) {
      const norm = normalizeLeagueScoreRow(row);
      const k = keyFor(norm);
      const prev = merged.get(k);
      if (
        !prev ||
        (norm.questionResults?.length || 0) > (prev.questionResults?.length || 0) ||
        norm.points >= prev.points
      ) {
        merged.set(k, norm);
      }
    }

    localStorage.setItem(
      `fey_league_scores_${cleanCode}`,
      JSON.stringify(Array.from(merged.values()))
    );
  } catch {}
}

/**
 * Consistent host ownership check across Arena, Lounge, and History views.
 */
export function isLeagueHost(
  league: FriendshipLeague,
  userId?: string | null,
  username?: string | null
): boolean {
  const cleanUsername = (username || "").trim().toLowerCase();
  const creatorUser = (league.creatorName || "").trim().toLowerCase();
  if (league.creatorId && userId && league.creatorId === userId) return true;
  if (cleanUsername && creatorUser && creatorUser === cleanUsername) return true;
  if (league.creatorId === "anonymous" || league.creatorId === "creator") return true;
  return false;
}

/**
 * Build the updated FriendshipLeague object when extending a league by `extraDrops`.
 * Automatically generates missing day question seeds, recalculates `endDate`,
 * reopens closed leagues, and unlocks the first newly added drop so a concluded
 * league immediately becomes active and playable again.
 */
export function buildExtendedLeagueState(
  league: FriendshipLeague,
  extraDrops: number
): {
  updatedLeague: FriendshipLeague;
  newDuration: number;
  nextUnlocked: number;
} {
  const prevDuration = Math.max(1, league.durationDays || 1);
  const count = Math.max(1, Math.floor(extraDrops));
  const newDuration = prevDuration + count;
  const nowIso = new Date().toISOString();

  const updatedSeedMap: Record<string, unknown> = { ...(league.dailySeedMap || {}) };
  for (let d = prevDuration + 1; d <= newDuration; d++) {
    if (!updatedSeedMap[`day_${d}`]) {
      const extraMap = generateDailyLeagueQuestions(
        1,
        league.questionsPerDay || 5,
        league.difficulty || "mixed",
        league.category || "all",
        `${league.code}_DAY_${d}`
      );
      updatedSeedMap[`day_${d}`] = extraMap["day_1"] || [];
    }
  }

  const currentUnlocked = Number(
    league.unlockedUpToDay || updatedSeedMap._unlockedUpToDay || 1
  );
  const nextUnlocked =
    league.attemptPolicy === "flexible" || league.attemptPolicy === "unlimited"
      ? newDuration
      : Math.min(newDuration, Math.max(currentUnlocked, prevDuration + 1));

  updatedSeedMap._unlockedUpToDay = nextUnlocked;
  updatedSeedMap._closed = false;
  updatedSeedMap._closedAt = null;
  updatedSeedMap._closedUpdatedAt = nowIso;

  let nextEndDate = league.endDate;
  if (league.startDate) {
    const start = new Date(`${league.startDate}T00:00:00Z`);
    if (!Number.isNaN(start.getTime())) {
      start.setUTCDate(start.getUTCDate() + (newDuration - 1));
      nextEndDate = start.toISOString().split("T")[0];
    }
  }

  const updatedLeague: FriendshipLeague = {
    ...league,
    durationDays: newDuration,
    endDate: nextEndDate,
    unlockedUpToDay: nextUnlocked,
    isClosed: false,
    closedAt: null,
    closedUpdatedAt: nowIso,
    dailySeedMap: updatedSeedMap as FriendshipLeague["dailySeedMap"],
  };

  return { updatedLeague, newDuration, nextUnlocked };
}

/**
 * Compute comprehensive status & user progress for a league.
 */
export function computeUserLeagueSummary(
  league: FriendshipLeague,
  userId: string,
  username: string,
  scoresOverride?: LeagueDailyScore[]
) {
  const totalDrops = Math.max(1, league.durationDays || 1);
  const status = getLeagueStatus(league.startDate, totalDrops);
  const scores = scoresOverride ?? getLocalLeagueScores(league.code);
  const leaderboard = aggregateLeagueLeaderboard(scores, status.dayNumber);

  const cleanName = (username || "").trim().toLowerCase();
  const keyMatch = (s: LeagueDailyScore) =>
    (cleanName && (s.username || "").trim().toLowerCase() === cleanName) ||
    (userId && s.userId === userId);

  const userLeaderboardEntry = leaderboard.find(
    (e) => (cleanName && (e.username || "").trim().toLowerCase() === cleanName) || (userId && e.userId === userId)
  );

  const myScores = scores.filter(keyMatch);
  const myCompletedDrops = new Set(myScores.map((s) => s.dayNumber));

  let maxScoredDrop = 1;
  for (const s of scores) {
    if (s.dayNumber > maxScoredDrop) maxScoredDrop = s.dayNumber;
  }

  const rawUnlocked = Number(
    league.unlockedUpToDay || (league.dailySeedMap as Record<string, unknown> | undefined)?._unlockedUpToDay || 1
  );
  const unlockedDrops =
    league.attemptPolicy === "flexible" || league.attemptPolicy === "unlimited"
      ? totalDrops
      : league.attemptPolicy === "strict"
      ? Math.min(totalDrops, Math.max(rawUnlocked, status.elapsedDays, maxScoredDrop))
      : Math.min(totalDrops, Math.max(rawUnlocked, maxScoredDrop));

  const isClosed = Boolean(
    league.isClosed || (league.dailySeedMap as Record<string, unknown> | undefined)?._closed
  );

  let nextDropNumber: number | null = null;
  if (!status.isUpcoming && !isClosed) {
    for (let d = 1; d <= Math.min(totalDrops, unlockedDrops); d++) {
      if (!myCompletedDrops.has(d)) {
        nextDropNumber = d;
        break;
      }
    }
  }

  const activeDropNumber =
    nextDropNumber ?? Math.min(totalDrops, Math.max(myCompletedDrops.size, unlockedDrops, 1));
  const todayScoreRows = myScores.filter((s) => s.dayNumber === activeDropNumber);
  const todayScoreRow = todayScoreRows[0] || undefined;

  const hasPlayableDrop = !isClosed && nextDropNumber !== null;
  const hasCompletedToday = !hasPlayableDrop;
  const userRank = userLeaderboardEntry?.rank ?? leaderboard.length + 1;
  const userTotalPoints = userLeaderboardEntry?.totalPoints ?? 0;
  const userTotalCorrect = userLeaderboardEntry?.totalCorrect ?? 0;
  const userDaysCompleted = userLeaderboardEntry?.daysCompleted ?? myCompletedDrops.size;

  // A league remains live if not closed and either calendar is active, unlimited mode is enabled, or the user still has unlocked playable drops
  const isOngoing =
    !isClosed &&
    !status.isUpcoming &&
    (status.isActive || hasPlayableDrop || league.attemptPolicy === "unlimited");

  return {
    status: {
      ...status,
      isActive: isOngoing,
      isCompleted: isClosed || (!status.isUpcoming && !isOngoing),
    },
    isClosed,
    elapsedDays: status.elapsedDays,
    totalDrops,
    unlockedDrops,
    nextDropNumber,
    activeDropNumber,
    hasPlayableDrop,
    scores,
    leaderboard,
    hasCompletedToday,
    todayScore: todayScoreRow?.score,
    todayPoints: todayScoreRow?.points,
    todayTotalQuestions: todayScoreRow?.totalQuestions ?? league.questionsPerDay,
    todayAttemptsCount: todayScoreRows.length,
    userRank,
    userTotalPoints,
    userTotalCorrect,
    userDaysCompleted,
    userDropsCompleted: userDaysCompleted,
  };
}
