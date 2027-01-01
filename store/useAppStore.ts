import type { Cue } from "@/lib/research-types";
import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import { safeLocalStorage } from "@/lib/safe-storage";
import { saveSessionAudio, loadAllSessionAudio } from "@/lib/audio-idb";
import { type Topic, type Difficulty, DIFFICULTY_XP } from "@/lib/topics";
import { checkNewAchievements, type AchievementStats } from "@/lib/achievements";
import { todayStr, daysBetween, uid, formatDateToIso, getYesterdayStr } from "@/lib/utils";
import { analytics } from "@/lib/analytics";
import { renameLocalChallengeParticipant } from "@/lib/trivia-challenge";
import { triggerCelestialAscension } from "@/lib/celestial-events";
import { syncFriendStreakCheckin, linkPushSubscriptionToUser } from "@/lib/push-notifications";
import { setOnboardedCookie } from "@/lib/onboarding-cookie";
import { setSoundEnabled } from "@/lib/sound";
import { isAnswerAccepted } from "@/lib/trivia-answer-overrides";
import { getTriviaPerformanceRemark } from "@/lib/trivia-remarks";
import {
  signUpWithEmail,
  signInWithEmail,
  signOutUser,
  syncStateToCloud,
  syncSessionToCloud,
} from "@/lib/auth-sync";
import {
  INITIAL_QUANT_PLAN_STATE,
  updateSkillsAndMissedQueue,
  type QuantPlanState,
  type QuantAssessmentSnapshot,
  type QuantPracticePlan,
  type QuantAnswerRecord,
} from "@/lib/quant-plan";
import type { MathleticsCategory } from "@/lib/mathletics-questions";

export interface CompletedSession {
  id: string;
  topicId: string;
  topicText: string;
  category: string;
  difficulty: Difficulty;
  date: string;
  researchMinutes: number;
  notes: string;
  summary: string;
  speakingSeconds: number;
  reflection: {
    interesting: string;
    hardest: string;
    different: string;
  };
  ratings: {
    confidence: number;
    understanding: number;
    communication: number;
  };
  xpEarned: number;
  tags: string[];
  audioBase64?: string; // Base64 speaking recording
}

export interface ActiveSession {
  id: string;
  topic: Topic;
  stage: "research" | "notes" | "speaking" | "reflection";
  startedAt: number;
  researchDurationMin: number;
  speakingDurationSec?: number;
  notes: string;
  cues?: Cue[];
  researchCompletedAt?: number;
  speakingCompletedAt?: number;
  classroomCode?: string;
  classroomSlot?: number;
}

export interface ScheduledTopicItem {
  date: string; // YYYY-MM-DD (scheduled date)
  topic: Topic;
  addedAt: number;
}

export function getNext7ScheduleDays(baseDateStr: string = todayStr()): string[] {
  const base = new Date(baseDateStr + "T00:00:00");
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(base);
    d.setDate(d.getDate() + i + 1);
    return formatDateToIso(d);
  });
}

export interface StreakData {
  current: number;
  longest: number;
  lastDate: string | null;
  total: number;
  history: Array<{ date: string; count: number }>;
  shields: number; // Scholar's seals of protection
}

// ─── Unified Streak Logic ────────────────────────────────────────────────────
export function advanceStreakState(
  streak: StreakData | undefined,
  today: string = todayStr()
): StreakData {
  const currentStreakVal = streak?.current ?? 0;
  let remainingShields = streak?.shields ?? 1;
  let currentStreak = currentStreakVal;

  if (streak?.lastDate === today) {
    // Already counted today
  } else if (streak?.lastDate && daysBetween(streak.lastDate, today) === 1) {
    currentStreak += 1;
  } else if (streak?.lastDate && daysBetween(streak.lastDate, today) === 2 && remainingShields > 0) {
    // Scholar's Seal preserved the streak!
    currentStreak += 1;
    remainingShields -= 1;
  } else {
    currentStreak = 1;
  }

  const longest = Math.max(streak?.longest ?? 0, currentStreak);

  // Build history entry
  const histEntry = { date: today, count: 1 };
  const historyList = Array.isArray(streak?.history) ? streak.history : [];
  const existingHist = historyList.find((h) => h.date === today);
  const newHistory = existingHist
    ? historyList.map((h) => (h.date === today ? { ...h, count: h.count + 1 } : h))
    : [histEntry, ...historyList];

  return {
    current: currentStreak,
    longest,
    lastDate: today,
    total: (streak?.total ?? 0) + (streak?.lastDate === today ? 0 : 1),
    history: newHistory.slice(0, 400),
    shields: remainingShields,
  };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function reconcileStreakState(state: any): StreakData {
  const today = todayStr();
  const activityDates = new Set<string>();

  if (Array.isArray(state?.sessions)) {
    for (const s of state.sessions) {
      if (s?.date) activityDates.add(s.date);
    }
  }

  if (Array.isArray(state?.triviaHistory)) {
    for (const t of state.triviaHistory) {
      if (t?.date) {
        activityDates.add(t.date);
      } else if (t?.timestamp) {
        const d = new Date(t.timestamp);
        activityDates.add(formatDateToIso(d));
      }
    }
  }

  if (Array.isArray(state?.articulateHistory)) {
    for (const a of state.articulateHistory) {
      if (a?.timestamp) {
        const d = new Date(a.timestamp);
        activityDates.add(formatDateToIso(d));
      }
    }
  }

  if (Array.isArray(state?.mathleticsHistory)) {
    for (const m of state.mathleticsHistory) {
      if (m?.date) {
        activityDates.add(m.date);
      } else if (m?.timestamp) {
        const d = new Date(m.timestamp);
        activityDates.add(formatDateToIso(d));
      }
    }
  }

  if (Array.isArray(state?.quantPlan?.activePlan?.completedDates)) {
    for (const d of state.quantPlan.activePlan.completedDates) {
      if (typeof d === "string") activityDates.add(d);
    }
  }
  if (Array.isArray(state?.quantPlan?.assessmentHistory)) {
    for (const a of state.quantPlan.assessmentHistory) {
      if (a?.date) activityDates.add(a.date);
    }
  }

  if (Array.isArray(state?.streak?.history)) {
    for (const h of state.streak.history) {
      if (h?.date) activityDates.add(h.date);
    }
  }

  const existingStreak: StreakData = state?.streak ?? {
    current: 0,
    longest: 0,
    lastDate: null,
    total: 0,
    history: [],
    shields: 1,
  };

  if (activityDates.size === 0) {
    return existingStreak;
  }

  // Sort dates ascending
  const sortedDates = Array.from(activityDates).sort();
  const mostRecentDate = sortedDates[sortedDates.length - 1];

  const fullHistory = Array.from(activityDates)
    .sort()
    .reverse()
    .map((date) => {
      const existing = existingStreak.history?.find((h) => h.date === date);
      return { date, count: existing?.count ?? 1 };
    });

  const diffFromToday = daysBetween(mostRecentDate, today);
  let currentStreak = 0;
  let shields = existingStreak.shields ?? 1;

  // Active if most recent was today (diff 0), yesterday (diff 1), or 2 days with shield
  if (diffFromToday <= 1 || (diffFromToday === 2 && shields > 0)) {
    let checkDate = new Date(mostRecentDate + "T00:00:00");
    let consecutive = 0;

    while (true) {
      const checkStr = formatDateToIso(checkDate);
      if (activityDates.has(checkStr)) {
        consecutive++;
        checkDate.setDate(checkDate.getDate() - 1);
      } else {
        const prevDate = new Date(checkDate);
        prevDate.setDate(prevDate.getDate() - 1);
        const prevStr = formatDateToIso(prevDate);
        if (activityDates.has(prevStr) && shields > 0) {
          shields--;
          consecutive++;
          checkDate = prevDate;
          checkDate.setDate(checkDate.getDate() - 1);
        } else {
          break;
        }
      }
    }

    currentStreak = consecutive;
  } else {
    currentStreak = 0;
  }

  // Compute longest consecutive streak across all historical activityDates
  let maxHistoricalStreak = 0;
  let runningStreak = 0;
  for (let i = 0; i < sortedDates.length; i++) {
    if (i === 0) {
      runningStreak = 1;
    } else {
      const gap = daysBetween(sortedDates[i - 1], sortedDates[i]);
      if (gap === 1) {
        runningStreak++;
      } else if (gap > 1) {
        runningStreak = 1;
      }
    }
    if (runningStreak > maxHistoricalStreak) {
      maxHistoricalStreak = runningStreak;
    }
  }

  const longest = Math.max(
    existingStreak.longest ?? 0,
    currentStreak,
    maxHistoricalStreak,
    sortedDates.length > 0 ? 1 : 0
  );

  return {
    current: currentStreak,
    longest,
    lastDate: mostRecentDate,
    total: Math.max(existingStreak.total ?? 0, sortedDates.length),
    history: fullHistory.slice(0, 400),
    shields,
  };
}

export interface UserProfile {
  id: string;
  username: string;
  bio: string;
  avatar: string;
  xp: number;
  unlockedAchievements: string[];
  createdAt?: number;
  email?: string;
  hasClaimedAccount?: boolean;
  isBanned?: boolean;
  banReason?: string;
  isDeactivated?: boolean;
}

export interface TriviaHistoryItem {
  id: string;
  timestamp: number;
  date: string;
  score: number;
  total: number;
  pct: number;
  gradeLabel: string;
  xpEarned: number;
  durationMinutes: number;
  questionIds: string[];
  selectedAnswers?: (number | null)[];
  isChallenge?: boolean;
  categoryBreakdown: { category: string; correct: number; total: number }[];
  reviewMode?: "instant" | "suspense";
  difficultyMode?: "random" | "easy" | "medium" | "hard";
  challengerName?: string;
  challengerScore?: number;
  challengerTotal?: number;
  challengerPct?: number;
}

export interface MathleticsHistoryItem {
  id: string;
  timestamp: number;
  date: string;
  score: number;
  total: number;
  pct: number;
  gradeLabel: string;
  xpEarned: number;
  agilityScore: number;
  questionIds: string[];
  selectedAnswers?: (number | null)[];
  isChallenge?: boolean;
  categoryBreakdown: { category: string; correct: number; total: number }[];
  difficultyMode?: "random" | "easy" | "medium" | "hard";
  challengerName?: string;
  challengerScore?: number;
}

export interface ArticulateHistoryItem {
  id: string; // room code
  roomCode: string;
  roomName?: string; // Custom match / group title e.g. "Lokin Labs Hangout", "Design vs Eng"
  hostName: string;
  myTeam?: "A" | "B" | "C" | "D" | null;
  status: "lobby" | "playing" | "round_end" | "game_over";
  scoreA: number;
  scoreB: number;
  scoreC?: number;
  scoreD?: number;
  scoreGoal: number;
  roundNumber: number;
  date: string;
  timestamp: number;
  durationSeconds?: number;
  totalParticipants?: number;
  participants?: Array<{ id: string; name: string; avatar: string; team?: "A" | "B" | "C" | "D" | null; isHost?: boolean }>;
  teamAName?: string;
  teamBName?: string;
  teamCName?: string;
  teamDName?: string;
  teamAColor?: string;
  teamBColor?: string;
  teamCColor?: string;
  teamDColor?: string;
  teamCount?: number;
  gameMode?: "classic" | "masterchef";
}

export interface FeedbackScheduleData {
  lastPromptedAt?: number;
  lastSkippedAt?: number;
  hasSubmitted?: boolean;
  lastSubmittedAt?: number;
}

export interface AppState {

  // Authentication & Onboarding
  isOnboarded: boolean;
  createAccount: (data: { username: string; avatar: string; bio?: string; interests: string[] }) => void;
  resetUserData: () => void;
  claimAccount: (email: string) => void;
  dismissClaimAccountPrompt: () => void;
  claimPromptDismissed: boolean;
  isClaimAccountModalOpen: boolean;
  openClaimAccountPrompt: () => void;
  closeClaimAccountPrompt: () => void;

  // Cloud Authentication & Sync (Supabase)
  authEmail: string | null;
  authUserId: string | null;
  isCloudSynced: boolean;
  lastCloudSyncAt: number | null;
  registerWithCloud: (email: string, password: string, confirmedUsername?: string) => Promise<{ success: boolean; error?: string; emailExists?: boolean }>;
  loginWithCloud: (email: string, password: string) => Promise<{ success: boolean; error?: string }>;
  logoutFromCloud: () => Promise<void>;
  syncToCloud: () => Promise<{ ok: boolean; needsReauth?: boolean; error?: string }>;

  // Profile
  profile: UserProfile;


  // Sessions
  sessions: CompletedSession[];
  activeSession: ActiveSession | null;
  pendingTopic: Topic | null;
  setPendingTopic: (topic: Topic | null) => void;
  queuedTomorrowTopic: { topic: Topic; queuedDate: string } | null;
  setQueuedTomorrowTopic: (topic: Topic | null) => void;
  scheduledTopics: ScheduledTopicItem[];
  scheduleTopicForDate: (topic: Topic, date: string) => void;
  queueTopicNextAvailableDay: (topic: Topic) => { scheduledDate: string | null; isFull: boolean };
  removeScheduledTopic: (date: string) => void;

  // Streak
  streak: StreakData;

  // Daily Quests
  claimedQuestIds: string[];
  claimQuestXP: (questId: string, xpReward: number) => void;
  buyStreakShield: () => boolean;

  // Settings
  settings: {
    enabledCategories: string[];
    favoriteCategories: string[];
    favoriteTopics: string[]; // List of favorited topic IDs
    preferredDifficulty: Difficulty | "any";
    difficultyMode: Difficulty; // The active difficulty mode for the daily sprint
    researchMin: number;
    speakingSec: number;
    mode: "roulette" | "path";
    alwaysSkipReflection?: boolean;
    soundEnabled?: boolean;
  };

  // Custom topics
  customTopics: Topic[];

  // Trivia tracking & history
  seenTriviaQuestionIds: string[];
  triviaHistory: TriviaHistoryItem[];

  // Mathletics tracking & history
  seenMathleticsQuestionIds: string[];
  mathleticsHistory: MathleticsHistoryItem[];

  // Quant Practice Plan (Level Check, daily plan, mastery & spaced review)
  quantPlan: QuantPlanState;

  // Actions
  startSession: (
    topic: Topic,
    researchMin: number,
    initialStage?: "research" | "speaking",
    speakingDurationSec?: number,
    initialNotes?: string,
    classroomCtx?: { code: string; slot: number }
  ) => string;
  updateActiveSessionStage: (stage: ActiveSession["stage"]) => void;
  updateActiveSessionSpeakingSec: (speakingDurationSec: number) => void;
  updateNotes: (notes: string) => void;
  updateCues: (cues: Cue[]) => void;
  completeSession: (data: {
    notes: string;
    speakingSeconds: number;
    reflection: CompletedSession["reflection"];
    ratings: CompletedSession["ratings"];
    audioBase64?: string;
  }) => { xpEarned: number; newAchievements: string[] };
  abandonSession: () => void;
  updateProfile: (data: Partial<AppState["profile"]>) => void;
  updateSettings: (data: Partial<AppState["settings"]>) => void;
  toggleFavoriteTopic: (topicId: string) => void;
  updateSessionAudio: (sessionId: string, audioBase64: string, speakingSeconds: number) => void;
  addCustomTopic: (topic: Omit<Topic, "id">) => void;
  removeCustomTopic: (id: string) => void;
  addXP: (amount: number) => void;
  markTriviaQuestionsSeen: (ids: string[]) => void;
  resetSeenTriviaQuestions: () => void;
  saveTriviaRound: (round: Omit<TriviaHistoryItem, "id" | "timestamp" | "date">) => void;
  reconcileTriviaHistoryWithOverrides: (
    questionLookup: Map<string, { id: string; answer: number; category: string }>
  ) => { updatedRounds: number; addedPoints: number; addedXp: number };
  clearTriviaHistory: () => void;
  markMathleticsQuestionsSeen: (ids: string[]) => void;
  resetSeenMathleticsQuestions: () => void;
  saveMathleticsRound: (round: Omit<MathleticsHistoryItem, "id" | "timestamp" | "date">) => void;
  clearMathleticsHistory: () => void;

  // Quant Practice Plan actions
  saveQuantAssessment: (
    snapshot: QuantAssessmentSnapshot,
    answers?: QuantAnswerRecord[],
    isRecheck?: boolean
  ) => void;
  startQuantPracticePlan: (config: {
    durationDays: 7 | 14 | 30;
    dailyQuestionCount: 5 | 7 | 10;
    focusCategories: MathleticsCategory[];
    baselineAssessment?: QuantAssessmentSnapshot | null;
  }) => QuantPracticePlan;
  updateQuantPracticePlan: (
    patch: Partial<Pick<QuantPracticePlan, "durationDays" | "dailyQuestionCount" | "focusCategories">>
  ) => void;
  completeQuantPracticeSession: (
    answers: QuantAnswerRecord[],
    isExtra?: boolean
  ) => { xpEarned: number; dayNumber: number; planJustCompleted: boolean };
  recordQuantArenaAnswers: (answers: QuantAnswerRecord[]) => void;
  endQuantPracticePlan: () => void;
  removeQuantMissedQuestion: (questionId: string) => void;
  saveQuantQuestionNote: (questionId: string, category: MathleticsCategory, note: string) => void;

  // Articulate online room history
  articulateHistory: ArticulateHistoryItem[];
  saveArticulateRoom: (item: ArticulateHistoryItem) => void;
  removeArticulateRoom: (roomCode: string) => void;

  // Game Guides & How to Play
  hasSeenArticulateGuide: boolean;
  hasSeenTriviaGuide: boolean;
  dismissArticulateGuide: () => void;
  dismissTriviaGuide: () => void;

  // Unified streak & activity synchronization
  recordDailyActivity: (date?: string) => void;
  syncActivityDates: (dates: string[]) => void;

  // NPS & Activity Feedback Prompt Scheduling
  feedbackSchedule: FeedbackScheduleData;
  isFeedbackPromptOpen: boolean;
  feedbackTriggerActivity?: string;
  openFeedbackPrompt: (activity?: string) => void;
  closeFeedbackPrompt: () => void;
  triggerActivityFeedbackIfEligible: (activity: string) => boolean;
  recordFeedbackSkipped: () => void;
  recordFeedbackSubmitted: () => void;

  // Safety Incident Reporting Modal
  isSafetyModalOpen: boolean;
  safetyModalContext?: { roomId?: string; targetUser?: string };
  openSafetyModal: (context?: { roomId?: string; targetUser?: string }) => void;
  closeSafetyModal: () => void;
}

const DEFAULT_ENABLED_CATEGORIES = [
  "Artificial Intelligence",
  "Technology",
  "Software Engineering",
  "Finance",
  "Economics",
  "Psychology",
  "Business",
  "History",
  "Science",
  "Philosophy",
  "Startups",
  "Culture",
  "Wildcard",
  "Medicine",
  "Personal Finance",
];

export const useAppStore = create<AppState>()(
  persist(
    (set, get) => ({
      isOnboarded: false,
      profile: {
        id: uid(),
        username: "",
        bio: "Building knowledge one topic at a time.",
        avatar: "/avatars/avatar-scholar.svg",
        xp: 0,
        unlockedAchievements: [],
        createdAt: Date.now(),
      },
      sessions: [],
      activeSession: null,
      pendingTopic: null,
      setPendingTopic: (topic) => set({ pendingTopic: topic }),
      queuedTomorrowTopic: null,
      scheduledTopics: [],
      setQueuedTomorrowTopic: (topic) => {
        const next7 = getNext7ScheduleDays();
        const tomorrowIso = next7[0];
        set((s) => {
          const existing = (s.scheduledTopics || []).filter((item) => item.date >= todayStr());
          if (!topic) {
            return {
              queuedTomorrowTopic: null,
              scheduledTopics: existing.filter((item) => item.date !== tomorrowIso),
            };
          }
          const withoutTomorrowOrSameTopic = existing.filter(
            (item) => item.date !== tomorrowIso && item.topic.id !== topic.id
          );
          const updated = [
            ...withoutTomorrowOrSameTopic,
            { date: tomorrowIso, topic, addedAt: Date.now() },
          ]
            .sort((a, b) => a.date.localeCompare(b.date))
            .slice(0, 7);
          return {
            queuedTomorrowTopic: { topic, queuedDate: todayStr() },
            scheduledTopics: updated,
          };
        });
      },
      scheduleTopicForDate: (topic, date) => {
        const today = todayStr();
        const next7 = getNext7ScheduleDays(today);
        const tomorrowIso = next7[0];
        set((s) => {
          const active = (s.scheduledTopics || []).filter(
            (item) => item.date >= today && item.date !== date && item.topic.id !== topic.id
          );
          const updated = [...active, { date, topic, addedAt: Date.now() }]
            .sort((a, b) => a.date.localeCompare(b.date))
            .slice(0, 7);
          const tomorrowEntry = updated.find((item) => item.date === tomorrowIso);
          return {
            scheduledTopics: updated,
            queuedTomorrowTopic: tomorrowEntry
              ? { topic: tomorrowEntry.topic, queuedDate: today }
              : null,
          };
        });
      },
      queueTopicNextAvailableDay: (topic) => {
        const today = todayStr();
        const next7 = getNext7ScheduleDays(today);
        const tomorrowIso = next7[0];
        const state = get();
        const active = (state.scheduledTopics || []).filter((item) => item.date >= today);

        // If this topic is already scheduled, return its date
        const already = active.find((item) => item.topic.id === topic.id);
        if (already) {
          return { scheduledDate: already.date, isFull: false };
        }

        const takenDates = new Set(active.map((item) => item.date));
        const openDate = next7.find((d) => !takenDates.has(d));
        if (!openDate || active.filter((item) => next7.includes(item.date)).length >= 7) {
          return { scheduledDate: null, isFull: true };
        }

        const updated = [...active, { date: openDate, topic, addedAt: Date.now() }]
          .sort((a, b) => a.date.localeCompare(b.date))
          .slice(0, 7);
        const tomorrowEntry = updated.find((item) => item.date === tomorrowIso);

        set({
          scheduledTopics: updated,
          queuedTomorrowTopic: tomorrowEntry
            ? { topic: tomorrowEntry.topic, queuedDate: today }
            : state.queuedTomorrowTopic,
        });
        return { scheduledDate: openDate, isFull: false };
      },
      removeScheduledTopic: (date) => {
        const today = todayStr();
        const tomorrowIso = getNext7ScheduleDays(today)[0];
        set((s) => {
          const updated = (s.scheduledTopics || []).filter((item) => item.date !== date);
          return {
            scheduledTopics: updated,
            queuedTomorrowTopic:
              date === tomorrowIso ? null : s.queuedTomorrowTopic,
          };
        });
      },
      streak: {
        current: 0,
        longest: 0,
        lastDate: null,
        total: 0,
        history: [],
        shields: 1, // 1 free Scholar's Seal on account creation
      },
      claimedQuestIds: [],
      authEmail: null,
      authUserId: null,
      isCloudSynced: false,
      lastCloudSyncAt: null,
      settings: {
        enabledCategories: DEFAULT_ENABLED_CATEGORIES,
        favoriteCategories: ["Artificial Intelligence", "Technology"],
        favoriteTopics: [],
        preferredDifficulty: "any",
        difficultyMode: "Scholar",
        researchMin: 15,
        speakingSec: 60,
        mode: "roulette",
        alwaysSkipReflection: false,
        soundEnabled: true,
      },
      customTopics: [],
      seenTriviaQuestionIds: [],
      triviaHistory: [],
      seenMathleticsQuestionIds: [],
      mathleticsHistory: [],
      quantPlan: INITIAL_QUANT_PLAN_STATE,
      articulateHistory: [],
      hasSeenArticulateGuide: false,
      hasSeenTriviaGuide: false,

      feedbackSchedule: {
        lastPromptedAt: undefined,
        lastSkippedAt: undefined,
        hasSubmitted: false,
        lastSubmittedAt: undefined,
      },
      isFeedbackPromptOpen: false,
      feedbackTriggerActivity: undefined,
      isSafetyModalOpen: false,
      safetyModalContext: undefined,

      registerWithCloud: async (email, password, confirmedUsername) => {
        const state = get();
        const trimmed = email.trim().toLowerCase();
        const chosenUsername =
          confirmedUsername?.trim() ||
          (state.profile.username && state.profile.username !== "Scholar" && state.profile.username !== "Learner"
            ? state.profile.username
            : "") ||
          "Player";
        const updatedProfile = {
          ...state.profile,
          username: chosenUsername,
        };

        const res = await signUpWithEmail(trimmed, password, {
          profile: updatedProfile,
          streak: state.streak,
          settings: state.settings,
          sessions: state.sessions,
          claimedQuestIds: state.claimedQuestIds,
        });

        if (res.success && res.user) {
          // If the email already existed and password matched, signUpWithEmail transparently
          // signed into the existing account. Merge cloud + local state into that single profile.
          if (res.isNewUser === false && res.data) {
            return get().loginWithCloud(trimmed, password);
          }

          const prevDeviceId = state.profile.id;
          const prevUsername = state.profile.username;

          set((s) => ({
            authEmail: trimmed,
            authUserId: res.user!.id,
            isCloudSynced: true,
            lastCloudSyncAt: Date.now(),
            profile: {
              ...s.profile,
              id: res.user!.id,
              email: trimmed,
              username: chosenUsername,
              hasClaimedAccount: true,
            },
            claimPromptDismissed: true,
            isClaimAccountModalOpen: false,
          }));

          if (typeof window !== "undefined") {
            localStorage.setItem("fey_player_name", chosenUsername);
            localStorage.setItem("fey_device_player_id", res.user!.id);
            linkPushSubscriptionToUser(res.user!.id);

            // Migrate pre-auth scores from local deviceId to the cloud account ID
            if (prevDeviceId && prevDeviceId !== res.user.id && chosenUsername) {
              fetch("/api/trivia/scores", {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  oldUsername: prevUsername,
                  newUsername: chosenUsername,
                  oldDeviceId: prevDeviceId,
                  newDeviceId: res.user.id,
                  authUserId: res.user.id,
                }),
              }).catch(() => {});
            }
          }

          analytics.identify(res.user.id, {
            email: trimmed,
            username: chosenUsername,
            hasClaimedAccount: true,
          });
          analytics.track("account_registered_cloud", { email: trimmed, username: chosenUsername });
          return { success: true };
        } else {
          return {
            success: false,
            emailExists: res.emailExists,
            error: res.error || "Failed to seal scholarship in the cloud.",
          };
        }
      },

      loginWithCloud: async (email, password) => {
        const trimmed = email.trim().toLowerCase();
        const res = await signInWithEmail(trimmed, password);
        if (res.success && res.user && res.data) {
          const local = get();
          const cloud = res.data;

          // Merge sessions: union by topicId + date or id
          const existingSessionKeys = new Set(local.sessions.map((s) => `${s.topicId}-${s.date}`));
          const cloudSessions = cloud.sessions || [];
          const mergedSessions = [...local.sessions];
          for (const cs of cloudSessions) {
            if (!existingSessionKeys.has(`${cs.topicId}-${cs.date}`)) {
              mergedSessions.push(cs);
            }
          }
          mergedSessions.sort((a, b) => (b.date > a.date ? 1 : -1));

          // Merge achievements
          const mergedAchievements = Array.from(
            new Set([...local.profile.unlockedAchievements, ...(cloud.unlockedAchievements || [])])
          );

          // Merge claimed quest ids
          const mergedQuests = Array.from(
            new Set([...local.claimedQuestIds, ...(cloud.claimedQuestIds || [])])
          );

          // Merge streak
          const mergedStreak: StreakData = {
            current: Math.max(local.streak.current, cloud.streak?.current || 0),
            longest: Math.max(local.streak.longest, cloud.streak?.longest || 0),
            total: Math.max(local.streak.total, cloud.streak?.total || 0),
            lastDate: cloud.streak?.lastDate || local.streak.lastDate,
            shields: Math.max(local.streak.shields, cloud.streak?.shields ?? 1),
            history: reconcileStreakState({
              sessions: mergedSessions,
              streak: {
                history: [...(local.streak.history || []), ...(cloud.streak?.history || [])],
              },
            }).history,
          };

          const finalXP = Math.max(local.profile.xp, cloud.profile.xp || 0);

          const cleanCloudName =
            cloud.profile.username && cloud.profile.username !== "Scholar" && cloud.profile.username !== "Learner"
              ? cloud.profile.username
              : "";
          const cleanLocalName =
            local.profile.username && local.profile.username !== "Scholar" && local.profile.username !== "Learner"
              ? local.profile.username
              : "";

          // Prefer the profile with more progress when merging two devices into one account
          const resolvedUsername =
            (local.profile.xp > (cloud.profile.xp || 0) ? cleanLocalName || cleanCloudName : cleanCloudName || cleanLocalName) ||
            "";

          const mergedProfile = {
            ...local.profile,
            id: res.user.id,
            email: res.user.email,
            username: resolvedUsername,
            avatar: (local.profile.xp > (cloud.profile.xp || 0) ? local.profile.avatar : cloud.profile.avatar) || cloud.profile.avatar || local.profile.avatar || "/avatars/avatar-scholar.svg",
            bio: (local.profile.xp > (cloud.profile.xp || 0) ? local.profile.bio : cloud.profile.bio) || cloud.profile.bio || local.profile.bio,
            xp: finalXP,
            unlockedAchievements: mergedAchievements,
            hasClaimedAccount: true,
          };
          const mergedSettings =
            local.profile.xp > (cloud.profile.xp || 0)
              ? local.settings || cloud.settings
              : cloud.settings || local.settings;

          set({
            isOnboarded: true,
            authEmail: res.user.email,
            authUserId: res.user.id,
            isCloudSynced: true,
            lastCloudSyncAt: Date.now(),
            profile: mergedProfile,
            sessions: mergedSessions,
            streak: mergedStreak,
            claimedQuestIds: mergedQuests,
            settings: mergedSettings,
          });
          for (const s of mergedSessions) {
            if (s.audioBase64 && s.audioBase64.startsWith("data:")) {
              saveSessionAudio(s.id, s.audioBase64).catch(() => {});
            }
          }
          setOnboardedCookie(true);
          linkPushSubscriptionToUser(res.user.id);

          // Immediately push the merged state back to Supabase so all other devices see it
          syncStateToCloud(res.user.id, {
            profile: mergedProfile,
            streak: mergedStreak,
            settings: mergedSettings,
            claimedQuestIds: mergedQuests,
          }).catch(() => {});

          if (typeof window !== "undefined") {
            if (resolvedUsername) {
              localStorage.setItem("fey_player_name", resolvedUsername);
            }
            localStorage.setItem("fey_device_player_id", res.user.id);

            // Migrate pre-auth scores from local deviceId to the cloud account ID
            if (local.profile.id && local.profile.id !== res.user.id && resolvedUsername) {
              fetch("/api/trivia/scores", {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  oldUsername: local.profile.username,
                  newUsername: resolvedUsername,
                  oldDeviceId: local.profile.id,
                  newDeviceId: res.user.id,
                  authUserId: res.user.id,
                }),
              }).catch(() => {});
            }
          }

          analytics.identify(res.user.id, {
            email: res.user.email,
            username: cloud.profile.username || local.profile.username,
          });
          analytics.track("account_logged_in_cloud", { email: res.user.email });

          return { success: true };
        } else {
          return { success: false, error: res.error || "Invalid email or password." };
        }
      },

      logoutFromCloud: async () => {
        await signOutUser();
        analytics.reset();
        if (typeof window !== "undefined") {
          try {
            localStorage.removeItem("fey_player_name");
            localStorage.removeItem("fey_device_player_id");
          } catch {
            /* ignore */
          }
        }
        set({
          isOnboarded: false,
          authEmail: null,
          authUserId: null,
          isCloudSynced: false,
          lastCloudSyncAt: null,
          profile: {
            id: uid(),
            username: "",
            email: undefined,
            bio: "Building knowledge one topic at a time.",
            avatar: "/avatars/avatar-scholar.svg",
            xp: 0,
            unlockedAchievements: [],
            hasClaimedAccount: false,
            createdAt: Date.now(),
          },
          sessions: [],
          activeSession: null,
          streak: {
            current: 0,
            longest: 0,
            lastDate: null,
            total: 0,
            history: [],
            shields: 1,
          },
          claimedQuestIds: [],
          claimPromptDismissed: false,
          isClaimAccountModalOpen: false,
        });
        setOnboardedCookie(false);
        analytics.track("account_logged_out_cloud", {});
      },

      syncToCloud: async () => {
        const state = get();
        const targetId = state.authUserId || state.profile.id;
        if (!targetId) {
          return { ok: false, needsReauth: true, error: "Sign in to sync your progress to the cloud." };
        }
        const res = await syncStateToCloud(targetId, {
          profile: state.profile,
          streak: state.streak,
          settings: state.settings,
          claimedQuestIds: state.claimedQuestIds,
        });
        if (res.ok) {
          set((s) => ({
            lastCloudSyncAt: Date.now(),
            isCloudSynced: true,
            authUserId: res.userId || s.authUserId,
            profile: res.userId ? { ...s.profile, id: res.userId } : s.profile,
          }));
        }
        return res;
      },

      createAccount: ({ username, avatar, bio, interests }) => {
        const state = get();
        const profileId = state.profile.id || uid();
        set((s) => ({
          isOnboarded: true,
          profile: {
            ...s.profile,
            id: profileId,
            username: username.trim(),
            avatar: avatar || "/avatars/avatar-scholar.svg",
            bio: bio?.trim() || "Building knowledge one topic at a time.",
            createdAt: s.profile.createdAt || Date.now(),
          },
          settings: {
            ...s.settings,
            favoriteCategories: interests.length > 0 ? interests : s.settings.favoriteCategories,
            enabledCategories: interests.length > 0 ? interests : s.settings.enabledCategories,
          },
        }));
        setOnboardedCookie(true);
        analytics.identify(profileId, {
          username: username.trim(),
          bio: bio?.trim(),
          interests,
        });
        analytics.track("onboarding_completed", {
          username: username.trim(),
          interests,
        });
      },

      resetUserData: () => {
        analytics.reset();
        setOnboardedCookie(false);
        set({
          isOnboarded: false,
          authEmail: null,
          authUserId: null,
          isCloudSynced: false,
          lastCloudSyncAt: null,
          profile: {
            id: uid(),
            username: "",
            bio: "Building knowledge one topic at a time.",
            avatar: "/avatars/avatar-scholar.svg",
            xp: 0,
            unlockedAchievements: [],
            createdAt: Date.now(),
          },
          sessions: [],
          activeSession: null,
          streak: {
            current: 0,
            longest: 0,
            lastDate: null,
            total: 0,
            history: [],
            shields: 1,
          },
          claimedQuestIds: [],
          seenTriviaQuestionIds: [],
          triviaHistory: [],
          customTopics: [],
          claimPromptDismissed: false,
          isClaimAccountModalOpen: false,
        });
      },

      claimPromptDismissed: false,
      isClaimAccountModalOpen: false,

      openClaimAccountPrompt: () => set({ isClaimAccountModalOpen: true }),
      closeClaimAccountPrompt: () => set({ isClaimAccountModalOpen: false }),

      claimAccount: (email: string) => {
        const trimmed = email.trim().toLowerCase();
        set((s) => ({
          profile: {
            ...s.profile,
            email: trimmed,
            hasClaimedAccount: true,
          },
          claimPromptDismissed: true,
          isClaimAccountModalOpen: false,
        }));
        const state = get();
        analytics.identify(state.profile.id, {
          email: trimmed,
          username: state.profile.username,
          hasClaimedAccount: true,
        });
        analytics.trackAccountClaimPrompt({
          streakCount: state.streak.current,
          action: "submitted",
          email: trimmed,
        });
      },

      dismissClaimAccountPrompt: () => {
        set({ claimPromptDismissed: true, isClaimAccountModalOpen: false });
        analytics.trackAccountClaimPrompt({
          streakCount: get().streak.current,
          action: "dismissed",
        });
      },


      startSession: (
        topic,
        researchMin,
        initialStage = "research",
        speakingDurationSec,
        initialNotes,
        classroomCtx
      ) => {
        const id = uid();
        set((s) => ({
          pendingTopic: null,
          queuedTomorrowTopic:
            s.queuedTomorrowTopic?.topic.id === topic.id ? null : s.queuedTomorrowTopic,
          scheduledTopics: (s.scheduledTopics || []).filter(
            (item) => item.topic.id !== topic.id
          ),
          activeSession: {
            id,
            topic,
            stage: initialStage,
            startedAt: Date.now(),
            researchDurationMin: researchMin,
            ...(speakingDurationSec ? { speakingDurationSec } : {}),
            notes:
              initialNotes !== undefined
                ? initialNotes
                : initialStage === "speaking"
                ? "Impromptu Articulation (Direct-to-speech sprint)"
                : "",
            ...(initialStage === "speaking" ? { researchCompletedAt: Date.now() } : {}),
            ...(classroomCtx?.code
              ? { classroomCode: classroomCtx.code, classroomSlot: classroomCtx.slot }
              : {}),
          },
        }));
        analytics.trackSprintStarted({
          topicId: topic.id,
          topicText: topic.text,
          category: topic.category,
          difficulty: topic.difficulty,
          mode: initialStage === "speaking" ? "impromptu" : "standard",
        });
        return id;
      },

      updateActiveSessionStage: (stage) => {
        const current = get().activeSession;
        if (current) {
          analytics.trackSprintStage({
            topicId: current.topic.id,
            stage,
          });
        }
        set((s) => ({
          activeSession: s.activeSession
            ? {
                ...s.activeSession,
                stage,
                ...(stage === "speaking" ? { researchCompletedAt: Date.now() } : {}),
                ...(stage === "reflection" ? { speakingCompletedAt: Date.now() } : {}),
              }
            : null,
        }));
      },

      updateActiveSessionSpeakingSec: (speakingDurationSec) => {
        set((s) => ({
          activeSession: s.activeSession
            ? {
                ...s.activeSession,
                speakingDurationSec,
              }
            : null,
        }));
      },

      updateCues: (cues) => {
        set((s) => ({
          activeSession: s.activeSession ? { ...s.activeSession, cues } : null,
        }));
      },

      updateNotes: (notes) => {
        set((s) => ({
          activeSession: s.activeSession ? { ...s.activeSession, notes } : null,
        }));
      },

      completeSession: (data) => {
        const state = get();
        if (!state.activeSession) return { xpEarned: 0, newAchievements: [] };
        const { topic, researchDurationMin } = state.activeSession;
        const today = todayStr();

        // Advance streak using unified helper
        const isFirstCompletionToday = state.streak?.lastDate !== today;
        const updatedStreak = advanceStreakState(state.streak, today);
        const currentStreak = updatedStreak.current;
        if (isFirstCompletionToday && currentStreak === 3) {
          updatedStreak.shields = (updatedStreak.shields ?? 0) + 1;
        }
        const remainingShields = updatedStreak.shields;
        const longest = updatedStreak.longest;

        // XP calculation
        let xpEarned = DIFFICULTY_XP[topic.difficulty] ?? 100;
        // streak bonus
        xpEarned += currentStreak * 10;
        // Day 2 habit cliff momentum bonus (+50 XP)
        if (isFirstCompletionToday && currentStreak === 2) {
          xpEarned += 50;
        }
        // research bonus
        if (researchDurationMin >= 20) xpEarned += 25;
        // speaking bonus
        if (data.speakingSeconds >= 45) {
          xpEarned += 30;
        } else if (data.speakingSeconds >= 20) {
          xpEarned += 15;
        }

        const completedSession: CompletedSession = {
          id: uid(),
          topicId: topic.id,
          topicText: topic.text,
          category: topic.category,
          difficulty: topic.difficulty,
          date: today,
          researchMinutes: researchDurationMin,
          notes: data.notes,
          summary: "",
          speakingSeconds: data.speakingSeconds,
          reflection: data.reflection,
          ratings: data.ratings,
          xpEarned,
          tags: topic.tags || [],
          audioBase64: data.audioBase64,
        };

        const newSessions = [completedSession, ...state.sessions];
        const newXP = state.profile.xp + xpEarned;

        // Check achievements
        const stats: AchievementStats = {
          totalSessions: newSessions.length,
          currentStreak,
          longestStreak: longest,
          researchMinutes: newSessions.reduce((a, s) => a + s.researchMinutes, 0),
          speakingMinutes: Math.round(newSessions.reduce((a, s) => a + s.speakingSeconds, 0) / 60),
          topicsMastered: newSessions.length,
          expertTopicsCompleted: newSessions.filter((s) => s.difficulty === "Expert").length,
          uniqueCategories: new Set(newSessions.map((s) => s.category)).size,
          constellationNodes: newSessions.length,
          xp: newXP,
        };

        const newAchievements = checkNewAchievements(stats, state.profile.unlockedAchievements);
        const newAchievementIds = newAchievements.map((a) => a.id);
        const achievementXP = newAchievements.reduce((a, ach) => a + ach.xpReward, 0);

        if (completedSession.audioBase64 && completedSession.audioBase64.startsWith("data:")) {
          saveSessionAudio(completedSession.id, completedSession.audioBase64).catch(() => {});
        }

        set({
          sessions: newSessions,
          activeSession: null,
          streak: updatedStreak,
          profile: {
            ...state.profile,
            xp: newXP + achievementXP,
            unlockedAchievements: [...state.profile.unlockedAchievements, ...newAchievementIds],
          },
        });

        analytics.trackSprintCompleted({
          topicId: topic.id,
          topicText: topic.text,
          category: topic.category,
          difficulty: topic.difficulty,
          xpEarned: xpEarned + achievementXP,
          durationSeconds: data.speakingSeconds,
          ratings: data.ratings,
        });

        analytics.trackStreakUpdated({
          streakCount: currentStreak,
          shieldsRemaining: remainingShields,
        });

        // If logged into cloud account, sync session and profile state in background
        if (state.authUserId) {
          syncFriendStreakCheckin(state.authUserId, today, updatedStreak.current);
          syncSessionToCloud(state.authUserId, completedSession).catch(() => {});
          syncStateToCloud(state.authUserId, {
            profile: {
              ...state.profile,
              xp: newXP + achievementXP,
              unlockedAchievements: [...state.profile.unlockedAchievements, ...newAchievementIds],
            },
            streak: updatedStreak,
            settings: state.settings,
            claimedQuestIds: state.claimedQuestIds,
          }).catch(() => {});
        }

        triggerCelestialAscension({
          kind: "sun",
          orbitLabel: "Speaking · +1 Sun",
          headline: "New Sun Added to Your Constellation",
          activityTitle: topic.text,
          badgeText: topic.category,
          rewardText: `+${xpEarned + achievementXP} XP`,
          category: topic.category,
        });

        return { xpEarned: xpEarned + achievementXP, newAchievements: newAchievementIds };
      },

      abandonSession: () => set({ activeSession: null }),

      claimQuestXP: (questId, xpReward) => {
        const state = get();
        if (state.claimedQuestIds.includes(questId)) return;
        const newClaimed = [...state.claimedQuestIds, questId];
        const newProfile = {
          ...state.profile,
          xp: state.profile.xp + xpReward,
        };
        set({
          claimedQuestIds: newClaimed,
          profile: newProfile,
        });
        if (state.authUserId) {
          syncStateToCloud(state.authUserId, {
            profile: newProfile,
            streak: state.streak,
            settings: state.settings,
            claimedQuestIds: newClaimed,
          }).catch(() => {});
        }
      },

      buyStreakShield: () => {
        const state = get();
        const cost = 150;
        if (state.profile.xp < cost) return false;
        const currentShields = state.streak.shields ?? 0;
        const newProfile = {
          ...state.profile,
          xp: state.profile.xp - cost,
        };
        const newStreak = {
          ...state.streak,
          shields: currentShields + 1,
        };
        set({
          profile: newProfile,
          streak: newStreak,
        });
        if (state.authUserId) {
          syncStateToCloud(state.authUserId, {
            profile: newProfile,
            streak: newStreak,
            settings: state.settings,
            claimedQuestIds: state.claimedQuestIds,
          }).catch(() => {});
        }
        return true;
      },

      updateProfile: (data) => {
        const oldUsername = get().profile.username;
        const newUsername = data.username?.trim();

        if (newUsername && newUsername !== oldUsername) {
          // 1. Sync local challenge scores in browser
          if (typeof window !== "undefined") {
            try {
              renameLocalChallengeParticipant(oldUsername, newUsername);
              localStorage.setItem("fey_player_name", newUsername);
            } catch {}

            // 2. Sync to Supabase so past scores in trivia_scores, league_scores & sessions reflect the new name
            fetch("/api/trivia/scores", {
              method: "PATCH",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                oldUsername,
                newUsername,
                deviceId: get().profile.id,
                authUserId: get().authUserId,
              }),
            }).catch(() => {});
          }
        }

        const updatedProfile = { ...get().profile, ...data };
        set({ profile: updatedProfile });

        const authUserId = get().authUserId;
        if (authUserId) {
          syncStateToCloud(authUserId, {
            profile: updatedProfile,
            streak: get().streak,
            settings: get().settings,
            claimedQuestIds: get().claimedQuestIds,
          }).catch(() => {});
        }
      },

      updateSettings: (data) => {
        if (typeof data.soundEnabled === "boolean") {
          setSoundEnabled(data.soundEnabled);
        }
        set((s) => ({ settings: { ...s.settings, ...data } }));
      },

      toggleFavoriteTopic: (topicId) => {
        const favs = get().settings.favoriteTopics || [];
        const isFav = favs.includes(topicId);
        set((s) => ({
          settings: {
            ...s.settings,
            favoriteTopics: isFav ? favs.filter((id) => id !== topicId) : [...favs, topicId],
          },
        }));
      },

      updateSessionAudio: (sessionId, audioBase64, speakingSeconds) => {
        if (audioBase64 && audioBase64.startsWith("data:")) {
          saveSessionAudio(sessionId, audioBase64).catch(() => {});
        }
        set((s) => ({
          sessions: s.sessions.map((sess) =>
            sess.id === sessionId
              ? { ...sess, audioBase64, speakingSeconds }
              : sess
          ),
        }));
      },

      addCustomTopic: (topic) => {
        const id = `custom-${uid()}`;
        set((s) => ({
          customTopics: [
            ...s.customTopics,
            { ...topic, id },
          ],
        }));
      },

      removeCustomTopic: (id) =>
        set((s) => ({
          customTopics: s.customTopics.filter((t) => t.id !== id),
        })),

      addXP: (amount) => {
        const state = get();
        const newProfile = {
          ...state.profile,
          xp: state.profile.xp + amount,
        };
        set({ profile: newProfile });
        if (state.authUserId) {
          syncStateToCloud(state.authUserId, {
            profile: newProfile,
            streak: state.streak,
            settings: state.settings,
            claimedQuestIds: state.claimedQuestIds,
          }).catch(() => {});
        }
      },

      markTriviaQuestionsSeen: (ids) =>
        set((s) => {
          const current = s.seenTriviaQuestionIds || [];
          const merged = Array.from(new Set([...current, ...ids]));
          return { seenTriviaQuestionIds: merged };
        }),

      resetSeenTriviaQuestions: () =>
        set({ seenTriviaQuestionIds: [] }),

      saveTriviaRound: (round) => {
        const state = get();
        const today = todayStr();
        const item: TriviaHistoryItem = {
          ...round,
          id: uid(),
          timestamp: Date.now(),
          date: today,
        };
        const existing = Array.isArray(state.triviaHistory) ? state.triviaHistory : [];
        const seenMerged = Array.from(
          new Set([...(state.seenTriviaQuestionIds || []), ...(round.questionIds || [])])
        );
        const updatedStreak = advanceStreakState(state.streak, today);
        set({
          triviaHistory: [item, ...existing].slice(0, 100),
          seenTriviaQuestionIds: seenMerged,
          streak: updatedStreak,
        });
        if (state.authUserId) {
          syncFriendStreakCheckin(state.authUserId, today, updatedStreak.current);
          syncStateToCloud(state.authUserId, {
            profile: state.profile,
            streak: updatedStreak,
            settings: state.settings,
            claimedQuestIds: state.claimedQuestIds,
          }).catch(() => {});
        }

        const isLeagueDrop = Boolean(round.gradeLabel && round.gradeLabel.includes(" · Drop "));
        const isChallenge = Boolean(round.challengerName);
        const topCat =
          round.categoryBreakdown && round.categoryBreakdown.length > 0
            ? [...round.categoryBreakdown].sort((a, b) => b.total - a.total)[0].category
            : "General Knowledge";

        if (isLeagueDrop) {
          triggerCelestialAscension({
            kind: "moon",
            orbitLabel: "Drop Completed · +1 Moon",
            headline: "New Moon Added to Your Constellation",
            activityTitle: round.gradeLabel,
            badgeText: `${round.score}/${round.total} (${round.pct}%)`,
            rewardText: `+${round.xpEarned} XP`,
            category: topCat,
          });
        } else if (isChallenge) {
          triggerCelestialAscension({
            kind: "moon",
            orbitLabel: "Challenge Completed · +1 Moon",
            headline: "New Moon Added to Your Constellation",
            activityTitle: `Challenge vs ${round.challengerName} (${round.score}/${round.total})`,
            badgeText: `${round.pct}% Accuracy`,
            rewardText: `+${round.xpEarned} XP`,
            category: topCat,
          });
        } else {
          triggerCelestialAscension({
            kind: "star",
            orbitLabel: "Quiz Completed · +1 Star",
            headline: "New Star Added to Your Constellation",
            activityTitle: `${topCat} Trivia Quiz (${round.score}/${round.total})`,
            badgeText: `${round.pct}% · ${round.gradeLabel}`,
            rewardText: `+${round.xpEarned} XP`,
            category: topCat,
          });
        }
      },

      reconcileTriviaHistoryWithOverrides: (questionLookup) => {
        const state = get();
        const existing = Array.isArray(state.triviaHistory) ? state.triviaHistory : [];
        if (existing.length === 0) return { updatedRounds: 0, addedPoints: 0, addedXp: 0 };

        let updatedRounds = 0;
        let addedPoints = 0;
        let addedXp = 0;

        const nextHistory = existing.map((item) => {
          const selected = item.selectedAnswers;
          if (!Array.isArray(selected) || selected.length === 0 || selected.length !== item.questionIds.length) {
            return item;
          }

          let regradedCorrect = 0;
          const byCat: Record<string, { correct: number; total: number }> = {};
          let matchedAll = true;

          for (let i = 0; i < item.questionIds.length; i++) {
            const q = questionLookup.get(item.questionIds[i]);
            if (!q) {
              matchedAll = false;
              continue;
            }
            if (!byCat[q.category]) byCat[q.category] = { correct: 0, total: 0 };
            byCat[q.category].total++;
            const ans = selected[i];
            if (ans !== null && ans !== undefined && ans >= 0 && isAnswerAccepted(q, ans)) {
              regradedCorrect++;
              byCat[q.category].correct++;
            }
          }

          const total = item.total || item.questionIds.length || 1;
          const cappedCorrect = Math.min(total, regradedCorrect);
          if (cappedCorrect <= item.score) return item;

          const delta = cappedCorrect - item.score;
          const newPct = Math.round((cappedCorrect / total) * 100);
          const isLeagueDrop = Boolean(item.gradeLabel && item.gradeLabel.includes(" · Drop "));
          const isChallenge = Boolean(item.isChallenge || item.challengerName);

          let targetXp = item.xpEarned;
          if (isLeagueDrop) {
            targetXp = item.xpEarned + delta * 10;
          } else if (isChallenge) {
            const baseXP = cappedCorrect * 12;
            const convictionBonus = 30;
            const accuracyBonus = newPct === 100 ? 100 : newPct >= 80 ? 60 : newPct >= 60 ? 30 : 0;
            const victorBonus =
              item.challengerScore !== undefined && cappedCorrect >= item.challengerScore ? 40 : 0;
            targetXp = Math.max(item.xpEarned, baseXP + convictionBonus + accuracyBonus + victorBonus);
          } else {
            const baseXP = cappedCorrect * 5;
            const accuracyBonus = newPct === 100 ? 40 : newPct >= 80 ? 25 : newPct >= 60 ? 10 : 0;
            targetXp = Math.max(item.xpEarned, baseXP + accuracyBonus);
          }

          const xpDelta = Math.max(0, targetXp - item.xpEarned);
          const newGradeLabel = isLeagueDrop
            ? item.gradeLabel
            : getTriviaPerformanceRemark(newPct, item.questionIds.join("")).gradeTitle;

          const nextBreakdown =
            matchedAll && Object.keys(byCat).length > 0
              ? Object.entries(byCat).map(([category, stat]) => ({
                  category,
                  correct: stat.correct,
                  total: stat.total,
                }))
              : item.categoryBreakdown;

          updatedRounds++;
          addedPoints += delta;
          addedXp += xpDelta;

          return {
            ...item,
            score: cappedCorrect,
            pct: newPct,
            xpEarned: targetXp,
            gradeLabel: newGradeLabel,
            categoryBreakdown: nextBreakdown,
          };
        });

        if (updatedRounds > 0) {
          set({ triviaHistory: nextHistory });
          if (addedXp > 0) {
            get().addXP(addedXp);
          }
        }

        return { updatedRounds, addedPoints, addedXp };
      },

      clearTriviaHistory: () =>
        set({ triviaHistory: [] }),

      markMathleticsQuestionsSeen: (ids) =>
        set((s) => {
          const current = s.seenMathleticsQuestionIds || [];
          const merged = Array.from(new Set([...current, ...ids]));
          return { seenMathleticsQuestionIds: merged };
        }),

      resetSeenMathleticsQuestions: () =>
        set({ seenMathleticsQuestionIds: [] }),

      saveMathleticsRound: (round) => {
        const state = get();
        const today = todayStr();
        const item: MathleticsHistoryItem = {
          ...round,
          id: uid(),
          timestamp: Date.now(),
          date: today,
        };
        const existing = Array.isArray(state.mathleticsHistory) ? state.mathleticsHistory : [];
        const updatedStreak = advanceStreakState(state.streak, today);
        set({
          mathleticsHistory: [item, ...existing].slice(0, 100),
          streak: updatedStreak,
        });
        if (state.authUserId) {
          syncFriendStreakCheckin(state.authUserId, today, updatedStreak.current);
          syncStateToCloud(state.authUserId, {
            profile: state.profile,
            streak: updatedStreak,
            settings: state.settings,
            claimedQuestIds: state.claimedQuestIds,
          }).catch(() => {});
        }

        const isChallenge = Boolean(round.challengerName);
        const topCat =
          round.categoryBreakdown && round.categoryBreakdown.length > 0
            ? [...round.categoryBreakdown].sort((a, b) => b.total - a.total)[0].category
            : "Mathematics";

        if (isChallenge) {
          triggerCelestialAscension({
            kind: "moon",
            orbitLabel: "Quant Duel · +1 Moon",
            headline: "New Moon Added to Your Constellation",
            activityTitle: `Quant vs ${round.challengerName} (${round.score}/${round.total})`,
            badgeText: `${round.pct}% Accuracy`,
            rewardText: `+${round.xpEarned} XP`,
            category: topCat,
          });
        } else {
          triggerCelestialAscension({
            kind: "star",
            orbitLabel: "Quant Sprint · +1 Star",
            headline: "New Star Added to Your Constellation",
            activityTitle: `${topCat} Sprint (${round.score}/${round.total})`,
            badgeText: `${round.pct}% · ${round.gradeLabel}`,
            rewardText: `+${round.xpEarned} XP`,
            category: topCat,
          });
        }
      },

      clearMathleticsHistory: () =>
        set({ mathleticsHistory: [] }),

      saveQuantAssessment: (snapshot, answers, isRecheck = false) => {
        const state = get();
        const today = todayStr();
        const curr = state.quantPlan || INITIAL_QUANT_PLAN_STATE;
        const nextHistory = [snapshot, ...(curr.assessmentHistory || [])].slice(0, 20);

        let nextSkills = { ...curr.categorySkills, ...snapshot.categories };
        let nextQueue = curr.missedQueue || [];
        if (answers && answers.length > 0) {
          const updated = updateSkillsAndMissedQueue(
            { ...curr, categorySkills: nextSkills },
            answers,
            today
          );
          // Keep diagnostic category scores as authoritative baseline, while preserving missed queue
          nextSkills = { ...updated.categorySkills, ...snapshot.categories };
          nextQueue = updated.missedQueue;
        }

        let nextActivePlan = curr.activePlan;
        let nextCompletedPlans = curr.completedPlans || [];
        if (isRecheck && nextActivePlan) {
          nextActivePlan = {
            ...nextActivePlan,
            recheckAssessment: snapshot,
            status: "completed",
            completedAt: nextActivePlan.completedAt ?? Date.now(),
          };
          nextCompletedPlans = [
            nextActivePlan,
            ...nextCompletedPlans.filter((p) => p.id !== nextActivePlan!.id),
          ].slice(0, 20);
        }

        const updatedStreak = advanceStreakState(state.streak, today);
        const seenMerged = Array.from(
          new Set([...(state.seenMathleticsQuestionIds || []), ...(snapshot.questionIds || [])])
        );
        const xpAward = snapshot.source === "diagnostic" ? 60 : 0;

        set({
          quantPlan: {
            ...curr,
            latestAssessment: snapshot,
            assessmentHistory: nextHistory,
            categorySkills: nextSkills,
            activePlan: nextActivePlan,
            completedPlans: nextCompletedPlans,
            missedQueue: nextQueue,
          },
          seenMathleticsQuestionIds: seenMerged,
          streak: snapshot.source === "diagnostic" ? updatedStreak : state.streak,
          profile:
            xpAward > 0
              ? { ...state.profile, xp: (state.profile.xp || 0) + xpAward }
              : state.profile,
        });

        if (snapshot.source === "diagnostic" && state.authUserId) {
          syncFriendStreakCheckin(state.authUserId, today, updatedStreak.current);
        }
      },

      startQuantPracticePlan: ({
        durationDays,
        dailyQuestionCount,
        focusCategories,
        baselineAssessment,
      }) => {
        const state = get();
        const today = todayStr();
        const curr = state.quantPlan || INITIAL_QUANT_PLAN_STATE;
        const baseline = baselineAssessment ?? curr.latestAssessment ?? null;
        const newPlan: QuantPracticePlan = {
          id: uid(),
          createdAt: Date.now(),
          startDate: today,
          durationDays,
          dailyQuestionCount,
          focusCategories: focusCategories.length > 0 ? focusCategories : ["Probability & Odds"],
          completedDates: [],
          logs: [],
          status: "active",
          baselineAssessment: baseline,
          recheckAssessment: null,
        };

        const archivedPrev =
          curr.activePlan && curr.activePlan.completedDates.length > 0
            ? [
                {
                  ...curr.activePlan,
                  status: "completed" as const,
                  completedAt: curr.activePlan.completedAt ?? Date.now(),
                },
                ...(curr.completedPlans || []).filter((p) => p.id !== curr.activePlan!.id),
              ].slice(0, 20)
            : curr.completedPlans || [];

        set({
          quantPlan: {
            ...curr,
            activePlan: newPlan,
            completedPlans: archivedPrev,
          },
        });
        return newPlan;
      },

      updateQuantPracticePlan: (patch) => {
        const state = get();
        const curr = state.quantPlan || INITIAL_QUANT_PLAN_STATE;
        if (!curr.activePlan) return;
        set({
          quantPlan: {
            ...curr,
            activePlan: {
              ...curr.activePlan,
              ...patch,
            },
          },
        });
      },

      completeQuantPracticeSession: (answers, isExtra = false) => {
        const state = get();
        const today = todayStr();
        const curr = state.quantPlan || INITIAL_QUANT_PLAN_STATE;
        const { categorySkills, missedQueue } = updateSkillsAndMissedQueue(curr, answers, today);

        const correctCount = answers.filter((a) => a.isCorrect).length;
        const totalCount = answers.length;
        const xpEarned = Math.max(20, correctCount * 12 + (isExtra ? 10 : 25));

        let nextPlan = curr.activePlan;
        let dayNumber = nextPlan ? nextPlan.completedDates.length : 0;
        let planJustCompleted = false;

        if (nextPlan && nextPlan.status === "active") {
          const alreadyDoneToday = nextPlan.completedDates.includes(today);
          const nextCompletedDates = alreadyDoneToday
            ? nextPlan.completedDates
            : [...nextPlan.completedDates, today];
          dayNumber = nextCompletedDates.length;
          const reachedEnd = nextCompletedDates.length >= nextPlan.durationDays;
          planJustCompleted = !alreadyDoneToday && reachedEnd;

          const newLog = {
            date: today,
            dayNumber,
            correct: correctCount,
            total: totalCount,
            isExtra: isExtra || alreadyDoneToday,
            timestamp: Date.now(),
          };

          nextPlan = {
            ...nextPlan,
            completedDates: nextCompletedDates,
            logs: [newLog, ...(nextPlan.logs || [])].slice(0, 120),
            status: reachedEnd ? "completed" : "active",
            completedAt: reachedEnd ? Date.now() : undefined,
          };
        }

        const updatedStreak = advanceStreakState(state.streak, today);
        const seenMerged = Array.from(
          new Set([
            ...(state.seenMathleticsQuestionIds || []),
            ...answers.map((a) => a.question.id),
          ])
        );

        set({
          quantPlan: {
            ...curr,
            categorySkills,
            missedQueue,
            activePlan: nextPlan,
          },
          seenMathleticsQuestionIds: seenMerged,
          streak: updatedStreak,
          profile: {
            ...state.profile,
            xp: (state.profile.xp || 0) + xpEarned,
          },
        });

        if (state.authUserId) {
          syncFriendStreakCheckin(state.authUserId, today, updatedStreak.current);
          syncStateToCloud(state.authUserId, {
            profile: { ...state.profile, xp: (state.profile.xp || 0) + xpEarned },
            streak: updatedStreak,
            settings: state.settings,
            claimedQuestIds: state.claimedQuestIds,
          }).catch(() => {});
        }

        return { xpEarned, dayNumber, planJustCompleted };
      },

      recordQuantArenaAnswers: (answers) => {
        const state = get();
        const today = todayStr();
        const curr = state.quantPlan || INITIAL_QUANT_PLAN_STATE;
        const { categorySkills, missedQueue } = updateSkillsAndMissedQueue(curr, answers, today);
        set({
          quantPlan: {
            ...curr,
            categorySkills,
            missedQueue,
          },
        });
      },

      endQuantPracticePlan: () => {
        const state = get();
        const curr = state.quantPlan || INITIAL_QUANT_PLAN_STATE;
        if (!curr.activePlan) return;
        const archived =
          curr.activePlan.completedDates.length > 0
            ? [
                {
                  ...curr.activePlan,
                  status: "completed" as const,
                  completedAt: curr.activePlan.completedAt ?? Date.now(),
                },
                ...(curr.completedPlans || []).filter((p) => p.id !== curr.activePlan!.id),
              ].slice(0, 20)
            : curr.completedPlans || [];
        set({
          quantPlan: {
            ...curr,
            activePlan: null,
            completedPlans: archived,
          },
        });
      },

      removeQuantMissedQuestion: (questionId) => {
        const state = get();
        const curr = state.quantPlan || INITIAL_QUANT_PLAN_STATE;
        set({
          quantPlan: {
            ...curr,
            missedQueue: (curr.missedQueue || []).filter((m) => m.questionId !== questionId),
          },
        });
      },

      saveQuantQuestionNote: (questionId, category, note) => {
        const state = get();
        const today = todayStr();
        const curr = state.quantPlan || INITIAL_QUANT_PLAN_STATE;
        const cleanNote = note.trim();
        const queue = [...(curr.missedQueue || [])];
        const idx = queue.findIndex((m) => m.questionId === questionId);

        if (idx >= 0) {
          queue[idx] = {
            ...queue[idx],
            userNote: cleanNote || undefined,
          };
        } else if (cleanNote) {
          queue.unshift({
            questionId,
            category,
            missedAt: today,
            nextReviewDate: today,
            missCount: 0,
            consecutiveCorrect: 0,
            userNote: cleanNote,
          });
        }

        set({
          quantPlan: {
            ...curr,
            missedQueue: queue.slice(0, 60),
          },
        });
      },

      saveArticulateRoom: (item) => {
        const state = get();
        const today = todayStr();
        const list = Array.isArray(state.articulateHistory) ? state.articulateHistory : [];
        const wasAlreadyGameOver = list.some(
          (r) => r.roomCode === item.roomCode && r.status === "game_over"
        );
        const filtered = list.filter((r) => r.roomCode !== item.roomCode);
        const updatedStreak = advanceStreakState(state.streak, today);
        set({
          articulateHistory: [item, ...filtered].slice(0, 20),
          streak: updatedStreak,
        });
        if (state.authUserId) {
          syncFriendStreakCheckin(state.authUserId, today, updatedStreak.current);
          syncStateToCloud(state.authUserId, {
            profile: state.profile,
            streak: updatedStreak,
            settings: state.settings,
            claimedQuestIds: state.claimedQuestIds,
          }).catch(() => {});
        }

        if (item.status === "game_over" && !wasAlreadyGameOver) {
          triggerCelestialAscension({
            kind: "moon",
            orbitLabel: "Party Match · +1 Moon",
            headline: "New Moon Added to Your Constellation",
            activityTitle: item.roomName || `Articulate Match (${item.roomCode})`,
            badgeText: `${item.teamAName || "Team A"} ${item.scoreA} – ${item.scoreB} ${item.teamBName || "Team B"}`,
            rewardText: `${Math.max(item.scoreA, item.scoreB)} pts`,
            category: "Culture",
          });
        }
      },

      removeArticulateRoom: (roomCode) =>
        set((s) => ({
          articulateHistory: (s.articulateHistory || []).filter(
            (r) => r.roomCode !== roomCode
          ),
        })),

      dismissArticulateGuide: () => set({ hasSeenArticulateGuide: true }),
      dismissTriviaGuide: () => set({ hasSeenTriviaGuide: true }),

      recordDailyActivity: (date = todayStr()) => {
        const state = get();
        const updatedStreak = advanceStreakState(state.streak, date);
        set({ streak: updatedStreak });
        if (state.authUserId) {
          syncFriendStreakCheckin(state.authUserId, date, updatedStreak.current);
          syncStateToCloud(state.authUserId, {
            profile: state.profile,
            streak: updatedStreak,
            settings: state.settings,
            claimedQuestIds: state.claimedQuestIds,
          }).catch(() => {});
        }
      },

      syncActivityDates: (dates) =>
        set((s) => {
          if (!Array.isArray(dates) || dates.length === 0) return {};
          const currentHist = s.streak?.history || [];
          const existingDates = new Set(currentHist.map((h) => h.date));
          const newEntries = dates
            .filter((d) => !existingDates.has(d))
            .map((d) => ({ date: d, count: 1 }));
          if (newEntries.length === 0) return {};

          const dummyState = {
            ...s,
            streak: {
              ...(s.streak || {}),
              history: [...newEntries, ...currentHist],
            },
          };
          return {
            streak: reconcileStreakState(dummyState),
          };
        }),

      // NPS & Activity Feedback Prompt Engine
      openFeedbackPrompt: (activity = "manual") =>
        set({ isFeedbackPromptOpen: true, feedbackTriggerActivity: activity }),

      closeFeedbackPrompt: () =>
        set({ isFeedbackPromptOpen: false }),

      triggerActivityFeedbackIfEligible: (activity: string) => {
        const state = get();
        const schedule = state.feedbackSchedule || {};
        const now = Date.now();

        // 1. If user already submitted feedback in the last 30 days, snooze
        if (schedule.hasSubmitted && schedule.lastSubmittedAt) {
          const daysSinceSubmitted = (now - schedule.lastSubmittedAt) / (1000 * 60 * 60 * 24);
          if (daysSinceSubmitted < 30) return false;
        }

        // 2. If user skipped, only show again after 1 full week (7 days)
        if (schedule.lastSkippedAt) {
          const daysSinceSkipped = (now - schedule.lastSkippedAt) / (1000 * 60 * 60 * 24);
          if (daysSinceSkipped < 7) return false;
        }

        // 3. New User check: For brand-new users, show only AFTER day 1
        // Existing users: account > 24h old OR streak >= 2 OR has XP / sessions / history
        const createdAt = state.profile?.createdAt || now;
        const hoursSinceCreated = (now - createdAt) / (1000 * 60 * 60);
        const hasExistingHistory =
          (state.streak?.current || 0) >= 2 ||
          (state.profile?.xp || 0) > 0 ||
          (state.sessions || []).length > 0 ||
          (state.triviaHistory || []).length > 0;

        const isBrandNewDayOneUser = hoursSinceCreated < 24 && !hasExistingHistory;

        if (isBrandNewDayOneUser) {
          // Brand-new day 1 user with no prior history; wait until day 2+
          return false;
        }

        // 4. Do not prompt more than once every 12 hours
        if (schedule.lastPromptedAt) {
          const hoursSincePrompt = (now - schedule.lastPromptedAt) / (1000 * 60 * 60);
          if (hoursSincePrompt < 12) return false;
        }

        // User is eligible! Trigger the prompt at the end of this activity
        set({
          isFeedbackPromptOpen: true,
          feedbackTriggerActivity: activity,
          feedbackSchedule: {
            ...schedule,
            lastPromptedAt: now,
          },
        });
        return true;
      },

      recordFeedbackSkipped: () => {
        const state = get();
        const schedule = state.feedbackSchedule || {};
        set({
          isFeedbackPromptOpen: false,
          feedbackSchedule: {
            ...schedule,
            lastSkippedAt: Date.now(),
          },
        });
      },

      recordFeedbackSubmitted: () => {
        const state = get();
        const schedule = state.feedbackSchedule || {};
        set({
          isFeedbackPromptOpen: false,
          feedbackSchedule: {
            ...schedule,
            hasSubmitted: true,
            lastSubmittedAt: Date.now(),
          },
        });
      },

      openSafetyModal: (context) =>
        set({ isSafetyModalOpen: true, safetyModalContext: context }),

      closeSafetyModal: () =>
        set({ isSafetyModalOpen: false, safetyModalContext: undefined }),
    }),

    {
      name: "fey-app-store",
      version: 13,
      storage: createJSONStorage(() => safeLocalStorage),
      partialize: (state) => {
        const rest = { ...state };
        delete (rest as Partial<AppState>).isFeedbackPromptOpen;
        delete (rest as Partial<AppState>).isSafetyModalOpen;
        delete (rest as Partial<AppState>).safetyModalContext;
        return {
          ...rest,
          sessions: Array.isArray(state.sessions)
            ? state.sessions.map((s) =>
                s.audioBase64 && s.audioBase64.startsWith("data:")
                  ? { ...s, audioBase64: undefined }
                  : s
              )
            : [],
        };
      },
      onRehydrateStorage: () => (state) => {
        if (state) {
          state.streak = reconcileStreakState(state);
          if (typeof state.settings?.soundEnabled === "boolean") {
            setSoundEnabled(state.settings.soundEnabled);
          }
          if (
            state.authUserId ||
            state.authEmail ||
            state.isCloudSynced ||
            (state.profile?.email && state.profile.email.includes("@"))
          ) {
            if (state.profile) {
              state.profile.hasClaimedAccount = true;
            }
          }

          // Migrate any legacy inline data: audio from localStorage into IndexedDB,
          // then rehydrate persisted recordings from IndexedDB back into memory.
          if (typeof window !== "undefined") {
            const legacyAudioSessions = (state.sessions || []).filter(
              (s) => s.audioBase64 && s.audioBase64.startsWith("data:")
            );
            const migratePromise = Promise.all(
              legacyAudioSessions.map((s) =>
                saveSessionAudio(s.id, s.audioBase64!).catch(() => {})
              )
            );
            migratePromise
              .then(() => loadAllSessionAudio())
              .then((audioMap) => {
                const keys = Object.keys(audioMap);
                if (keys.length === 0) return;
                useAppStore.setState((curr) => {
                  let changed = false;
                  const nextSessions = curr.sessions.map((s) => {
                    if (!s.audioBase64 && audioMap[s.id]) {
                      changed = true;
                      return { ...s, audioBase64: audioMap[s.id] };
                    }
                    return s;
                  });
                  return changed ? { sessions: nextSessions } : curr;
                });
              })
              .catch(() => {});
          }
        }
      },
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      migrate: (persistedState: any, fromVersion: number) => {
        const state = { ...persistedState };
        // Preserve recent activeSession across refreshes; only clear if older than 12 hours
        if (
          state.activeSession &&
          typeof state.activeSession.startedAt === "number" &&
          Date.now() - state.activeSession.startedAt > 12 * 60 * 60 * 1000
        ) {
          state.activeSession = null;
        }

        // Ensure triviaHistory & articulateHistory arrays exist
        state.triviaHistory = Array.isArray(state?.triviaHistory) ? state.triviaHistory : [];
        state.articulateHistory = Array.isArray(state?.articulateHistory) ? state.articulateHistory : [];

        // v1/v2 → v3 (or unversioned): auto-add any categories that didn't exist yet
        if (fromVersion === undefined || fromVersion < 3) {
          const existing: string[] = state?.settings?.enabledCategories ?? [];
          const merged = Array.from(new Set([...existing, ...DEFAULT_ENABLED_CATEGORIES]));
          state.settings = {
            ...(state?.settings ?? {}),
            enabledCategories: merged,
          };
        }

        // v3 → v4: handle onboarding state for existing beta testers/users
        if (fromVersion === undefined || fromVersion < 4) {
          const hasUsername =
            typeof state?.profile?.username === "string" &&
            state.profile.username.trim().length > 0 &&
            state.profile.username !== "Learner";
          const hasSessions = Array.isArray(state?.sessions) && state.sessions.length > 0;
          state.isOnboarded = Boolean(hasUsername || hasSessions);
          if (!state.profile?.avatar || state.profile.avatar === "🧠") {
            state.profile = { ...(state?.profile ?? {}), avatar: "/avatars/avatar-scholar.svg" };
          }
        }

        // v4 → v5: ensure enabledCategories strictly reflects user's chosen favorite categories if set
        if (fromVersion === undefined || fromVersion < 5) {
          const favs: string[] = state?.settings?.favoriteCategories ?? [];
          if (favs.length > 0) {
            state.settings = {
              ...(state?.settings ?? {}),
              enabledCategories: favs,
            };
          }
        }

        // v5 → v6: habit mechanics (Scholar's Seal and daily quests)
        if (fromVersion === undefined || fromVersion < 6) {
          state.streak = {
            ...(state?.streak ?? {}),
            shields: state?.streak?.shields ?? 1,
          };
          state.claimedQuestIds = state?.claimedQuestIds ?? [];
        }

        // v6 → v7: difficulty modes (Novice / Scholar / Expert)
        if (fromVersion === undefined || fromVersion < 7) {
          state.settings = {
            ...(state?.settings ?? {}),
            difficultyMode: state?.settings?.difficultyMode ?? "Scholar",
          };
          // Normalize any legacy difficulty strings on completed sessions
          if (Array.isArray(state?.sessions)) {
            state.sessions = state.sessions.map((s: { difficulty?: string }) => {
              const d = s.difficulty?.toLowerCase();
              const normalized =
                d === "beginner" ? "Novice" :
                d === "intermediate" ? "Scholar" :
                (d === "advanced" || d === "expert") ? "Expert" :
                s.difficulty ?? "Scholar";
              return { ...s, difficulty: normalized };
            });
          }
        }

        // v9 → v10: Reconcile streak state from all historical activities
        state.streak = reconcileStreakState(state);

        // v10 → v11: Ensure hasSeenArticulateGuide & hasSeenTriviaGuide exist
        if (fromVersion === undefined || fromVersion < 11) {
          state.hasSeenArticulateGuide = typeof state?.hasSeenArticulateGuide === "boolean" ? state.hasSeenArticulateGuide : false;
          state.hasSeenTriviaGuide = typeof state?.hasSeenTriviaGuide === "boolean" ? state.hasSeenTriviaGuide : false;
        }

        // v11 → v12: Ensure quantPlan state exists
        if (fromVersion === undefined || fromVersion < 12 || !state.quantPlan) {
          state.quantPlan = {
            ...INITIAL_QUANT_PLAN_STATE,
            ...(state?.quantPlan ?? {}),
          };
        }

        // v12 → v13: Backfill seenTriviaQuestionIds from triviaHistory (including league drops & challenges)
        if (fromVersion === undefined || fromVersion < 13) {
          const existingSeen: string[] = Array.isArray(state?.seenTriviaQuestionIds)
            ? state.seenTriviaQuestionIds
            : [];
          const historyIds: string[] = [];
          if (Array.isArray(state?.triviaHistory)) {
            for (const item of state.triviaHistory) {
              if (Array.isArray(item?.questionIds)) {
                historyIds.push(...item.questionIds);
              }
            }
          }
          state.seenTriviaQuestionIds = Array.from(new Set([...existingSeen, ...historyIds]));
        }

        state.hasSeenArticulateGuide = typeof state?.hasSeenArticulateGuide === "boolean" ? state.hasSeenArticulateGuide : false;
        state.hasSeenTriviaGuide = typeof state?.hasSeenTriviaGuide === "boolean" ? state.hasSeenTriviaGuide : false;

        // Purge legacy default "Scholar" / "Learner" username
        if (state?.profile?.username === "Scholar" || state?.profile?.username === "Learner") {
          state.profile.username = "";
        }

        // Ensure profile has an id
        if (!state?.profile?.id) {
          state.profile = {
            ...(state?.profile ?? {}),
            id: uid(),
          };
        }

        return state;
      },
    }
  )
);
