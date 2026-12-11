"use client";

import React, { useState, useEffect, useMemo, useRef, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Trophy,
  Swords,
  Timer,
  RotateCcw,
  Share2,
  Check,
  Sparkles,
  ChevronRight,
  ChevronDown,
  ArrowRight,
  ArrowLeft,
  Crown,
  CheckCircle2,
  XCircle,
  Download,
  Users,
  Award,
  Lock,
  Plus,
  Trash2,
  Zap,
  Calendar,
  ShieldCheck,
} from "lucide-react";
import confetti from "canvas-confetti";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { MathView } from "@/components/math/MathView";
import { computeWallClockRemaining } from "@/lib/quiz-session-guard";
import {
  type MathleticsLeague,
  type MathleticsLeagueScore,
  type MathleticsLeaderboardEntry,
  getMathleticsLeagueStatus,
  getQuestionsForMathleticsLeagueDay,
  calculateMathleticsPoints,
  aggregateMathleticsLeaderboard,
  generateDailyMathleticsQuestions,
  mergeMathleticsLeagueState,
  saveLocalMathleticsLeague,
  removeLocalMathleticsLeague,
  getMathleticsLeagueShareUrl,
  normalizeMathleticsScore,
} from "@/lib/mathletics-league";
import { type MathleticsQuestion } from "@/lib/mathletics-questions";
import { generateMathleticsCardCanvas } from "@/lib/mathletics-card-canvas";
import { copyTextToClipboard } from "@/lib/clipboard";
import { useAppStore } from "@/store/useAppStore";
import PostGameFriendStreakModal from "@/components/notifications/PostGameFriendStreakModal";
import DropsBrowser, { type DropFilterState } from "@/components/games/DropsBrowser";
import { todayStr, cn } from "@/lib/utils";

interface MathleticsLeagueClientProps {
  code?: string;
  initialLeague: MathleticsLeague;
  initialScores: MathleticsLeagueScore[];
  initialLeaderboard: MathleticsLeaderboardEntry[];
}

const QUESTION_TIME_LIMIT = 25;

export default function MathleticsLeagueClient({
  code,
  initialLeague,
  initialScores,
  initialLeaderboard,
}: MathleticsLeagueClientProps) {
  const router = useRouter();
  const { profile, streak, settings, addXP } = useAppStore();

  const [league, setLeague] = useState<MathleticsLeague>(initialLeague);
  const [scores, setScores] = useState<MathleticsLeagueScore[]>(initialScores);
  const [leaderboard, setLeaderboard] = useState<MathleticsLeaderboardEntry[]>(initialLeaderboard);

  // Keep a ref to latest league so fetchLeagueData remains referentially stable
  // and never triggers an infinite useEffect re-fetch loop when setLeague updates state.
  const leagueRef = useRef<MathleticsLeague>(league);
  useEffect(() => {
    leagueRef.current = league;
  }, [league]);

  const isFetchingRef = useRef(false);

  // Live league data fetcher (stable callback — depends only on route code)
  const fetchLeagueData = useCallback(async () => {
    const currentLeague = leagueRef.current;
    const leagueCode = code || currentLeague.code;
    if (!leagueCode || isFetchingRef.current) return;
    isFetchingRef.current = true;
    try {
      const q = new URLSearchParams({
        code: leagueCode,
        t: currentLeague.title || "",
        c: currentLeague.creatorName || "",
        d: String(currentLeague.durationDays || 1),
        q: String(currentLeague.questionsPerDay || 10),
        cat: currentLeague.category || "all",
        diff: currentLeague.difficulty || "random",
        fmt: currentLeague.format || (currentLeague.durationDays === 1 ? "sprint_duel" : "marathon"),
        tim: String(currentLeague.questionTimerSeconds || 25),
        u: String(currentLeague.unlockedUpToDay || 1),
      });
      const res = await fetch(`/api/mathletics/league?${q.toString()}`);
      if (!res.ok) return;
      const data = await res.json();
      if (data.success && Array.isArray(data.scores)) {
        setScores((prevScores) => {
          const scoreMap = new Map<string, MathleticsLeagueScore>();
          for (const s of prevScores) {
            const playerKey = (s.username || s.userId || "").trim().toLowerCase();
            scoreMap.set(`${playerKey}_${s.dayNumber}`, s);
          }
          for (const s of data.scores) {
            const playerKey = (s.username || s.userId || "").trim().toLowerCase();
            const existing = scoreMap.get(`${playerKey}_${s.dayNumber}`);
            if (!existing || s.points >= existing.points) {
              scoreMap.set(`${playerKey}_${s.dayNumber}`, s);
            }
          }
          const merged = Array.from(scoreMap.values()).map(normalizeMathleticsScore);
          if (typeof window !== "undefined") {
            try {
              localStorage.setItem(`fey_math_league_scores_${leagueCode}`, JSON.stringify(merged));
            } catch {}
          }
          const latestLeague = leagueRef.current;
          const curStatus = getMathleticsLeagueStatus(latestLeague.startDate, latestLeague.durationDays);
          setLeaderboard(aggregateMathleticsLeaderboard(merged, curStatus.dayNumber));
          return merged;
        });

        if (data.league) {
          setLeague((prev) => {
            const mergedLeague = mergeMathleticsLeagueState(prev, data.league);
            saveLocalMathleticsLeague(mergedLeague);
            return mergedLeague;
          });
        }
      }
    } catch {
      // Ignore transient network errors
    } finally {
      isFetchingRef.current = false;
    }
  }, [code]);

  // Sync with local storage on mount & auto-backfill local scores to cloud
  useEffect(() => {
    const leagueCode = code || initialLeague.code;
    if (typeof window !== "undefined" && leagueCode) {
      try {
        const stored = localStorage.getItem(`fey_math_league_${leagueCode}`);
        let activeLeague = initialLeague;
        if (stored) {
          const parsed = JSON.parse(stored);
          if (parsed && parsed.code) {
            activeLeague = mergeMathleticsLeagueState(initialLeague, parsed);
            setLeague(activeLeague);
          }
        }
        saveLocalMathleticsLeague(activeLeague);

        const storedScoresRaw = localStorage.getItem(`fey_math_league_scores_${leagueCode}`);
        const localScores: MathleticsLeagueScore[] = storedScoresRaw ? JSON.parse(storedScoresRaw) : [];

        // Resume in-flight Mathletics drop on hard refresh (wall-clock timer, never restarts Q1)
        const inFlightKey = `fey_math_league_in_flight_${leagueCode}`;
        const inFlightRaw = localStorage.getItem(inFlightKey);
        if (inFlightRaw) {
          let resumed = false;
          try {
            const saved = JSON.parse(inFlightRaw);
            if (saved && saved.dayNumber && Array.isArray(saved.questionIds) && saved.questionIds.length > 0) {
              const dayQuestions = getQuestionsForMathleticsLeagueDay(activeLeague, saved.dayNumber);
              const qMap = new Map(dayQuestions.map((q) => [q.id, q]));
              const orderedQs = (saved.questionIds as string[])
                .map((id) => qMap.get(id))
                .filter(Boolean) as MathleticsQuestion[];

              const savedAnswers: Array<{
                questionId: string;
                selected: number;
                isCorrect: boolean;
                timeSpentSeconds: number;
                bonusPoints: number;
              }> = Array.isArray(saved.answers) ? [...saved.answers] : [];
              const answeredSet = new Set(savedAnswers.map((a) => a.questionId));
              let nextIdx = orderedQs.findIndex((q) => !answeredSet.has(q.id));
              const qLimit = saved.questionTimeLimit || questionTimeLimit;
              let remaining = computeWallClockRemaining(saved.questionStartedAt || saved.startTime || Date.now(), qLimit);

              if (nextIdx !== -1 && remaining <= 0) {
                savedAnswers.push({
                  questionId: orderedQs[nextIdx].id,
                  selected: -1,
                  isCorrect: false,
                  timeSpentSeconds: qLimit,
                  bonusPoints: 0,
                });
                answeredSet.add(orderedQs[nextIdx].id);
                nextIdx = orderedQs.findIndex((q) => !answeredSet.has(q.id));
                remaining = qLimit;
              }

              if (orderedQs.length > 0 && nextIdx !== -1) {
                resumed = true;
                const hydratedAnswers = savedAnswers
                  .map((a) => {
                    const q = qMap.get(a.questionId);
                    return q
                      ? {
                          question: q,
                          selected: a.selected,
                          isCorrect: a.isCorrect,
                          timeSpentSeconds: a.timeSpentSeconds,
                          bonusPoints: a.bonusPoints,
                        }
                      : null;
                  })
                  .filter(Boolean) as Array<{
                  question: MathleticsQuestion;
                  selected: number;
                  isCorrect: boolean;
                  timeSpentSeconds: number;
                  bonusPoints: number;
                }>;

                const restoredAgility = hydratedAnswers.reduce(
                  (sum, a) => sum + (a.isCorrect ? 100 + (a.bonusPoints || 0) : 0),
                  0
                );

                localStorage.setItem(
                  inFlightKey,
                  JSON.stringify({
                    ...saved,
                    answers: savedAnswers,
                    questionStartedAt: remaining === qLimit ? Date.now() : (saved.questionStartedAt || Date.now()),
                  })
                );

                setActiveDay(saved.dayNumber);
                setQuestions(orderedQs);
                setUserAnswers(hydratedAnswers);
                setRoundAgilityScore(restoredAgility);
                setCurrentIndex(nextIdx);
                setSelectedOption(null);
                setIsAnswerRevealed(false);
                setTimeLeft(Math.max(1, remaining));
                setIsTimerActive(true);
                setPhase("playing");
                setAttemptFeedback(
                  `Resumed Day ${saved.dayNumber} at Question ${nextIdx + 1} of ${orderedQs.length}. Previous answers and clock were preserved.`
                );
              }
            }
          } catch {}
          if (!resumed) {
            localStorage.removeItem(inFlightKey);
          }
        }

        if (localScores.length > 0 || initialScores.length > 0) {
          const scoreMap = new Map<string, MathleticsLeagueScore>();
          for (const s of initialScores) {
            const playerKey = (s.username || s.userId || "").trim().toLowerCase();
            scoreMap.set(`${playerKey}_${s.dayNumber}`, s);
          }
          for (const s of localScores) {
            const playerKey = (s.username || s.userId || "").trim().toLowerCase();
            const existing = scoreMap.get(`${playerKey}_${s.dayNumber}`);
            if (!existing || s.points >= existing.points) {
              scoreMap.set(`${playerKey}_${s.dayNumber}`, s);
            }
          }
          const merged = Array.from(scoreMap.values()).map(normalizeMathleticsScore);
          setScores(merged);
          const currentStatus = getMathleticsLeagueStatus(activeLeague.startDate, activeLeague.durationDays);
          setLeaderboard(aggregateMathleticsLeaderboard(merged, currentStatus.dayNumber));
        }

        // Auto-heal: If user has a local attempt not yet recorded on server, push it to cloud!
        const cleanUser = (profile.username || "Scholar").trim().toLowerCase();
        for (const ls of localScores) {
          const isMine =
            (ls.username || "").trim().toLowerCase() === cleanUser ||
            (profile.id && ls.userId === profile.id);
          const inCloud = (initialScores || []).some(
            (is) =>
              is.dayNumber === ls.dayNumber &&
              ((is.username || "").trim().toLowerCase() === cleanUser ||
                (profile.id && is.userId === profile.id))
          );
          if (isMine && !inCloud) {
            fetch("/api/mathletics/league/score", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                ...ls,
                leagueTitle: activeLeague.title,
                creatorName: activeLeague.creatorName,
                durationDays: activeLeague.durationDays,
                format: activeLeague.format,
              }),
            })
              .then(() => fetchLeagueData())
              .catch(() => {});
          }
        }
      } catch {}
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code]);

  // Phase state: overview | playing | round_summary
  const [phase, setPhase] = useState<"overview" | "playing" | "round_summary">("overview");

  // Live background polling: sync every 25s when not actively answering questions, and on window focus
  useEffect(() => {
    if (phase === "playing") return;
    fetchLeagueData();

    const interval = setInterval(() => {
      if (typeof document !== "undefined" && document.visibilityState === "hidden") return;
      fetchLeagueData();
    }, 25000);

    const handleFocus = () => {
      if (typeof document !== "undefined" && document.visibilityState === "visible") {
        fetchLeagueData();
      }
    };

    window.addEventListener("focus", handleFocus);
    document.addEventListener("visibilitychange", handleFocus);

    return () => {
      clearInterval(interval);
      window.removeEventListener("focus", handleFocus);
      document.removeEventListener("visibilitychange", handleFocus);
    };
  }, [phase, fetchLeagueData]);

  // Game state
  const [activeDay, setActiveDay] = useState<number>(1);
  const [questions, setQuestions] = useState<MathleticsQuestion[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [isAnswerRevealed, setIsAnswerRevealed] = useState(false);
  const [timeLeft, setTimeLeft] = useState(initialLeague.questionTimerSeconds || 25);
  const [isTimerActive, setIsTimerActive] = useState(false);
  const [userAnswers, setUserAnswers] = useState<
    Array<{
      question: MathleticsQuestion;
      selected: number;
      isCorrect: boolean;
      timeSpentSeconds: number;
      bonusPoints: number;
    }>
  >([]);
  const [roundAgilityScore, setRoundAgilityScore] = useState(0);
  const [isSubmittingScore, setIsSubmittingScore] = useState(false);
  const [isUpdatingLeague, setIsUpdatingLeague] = useState(false);
  const [attemptFeedback, setAttemptFeedback] = useState("");
  const [expandedParticipants, setExpandedParticipants] = useState<Record<string, boolean>>({});

  // Share and proof card
  const [copiedLink, setCopiedLink] = useState(false);
  const [isExportingCard, setIsExportingCard] = useState(false);
  const [cardCopied, setCardCopied] = useState(false);

  const questionTimeLimit = Math.max(25, Number(league.questionTimerSeconds) || 25);
  const status = getMathleticsLeagueStatus(league.startDate, league.durationDays);
  const isSprintDuel = league.format === "sprint_duel" || league.durationDays === 1;

  const myUsername = (profile.username || "Scholar").trim().toLowerCase();
  const myUserId = profile.id || myUsername;

  // Check if current user has already completed each day
  const myScoresByDay = useMemo(() => {
    const map = new Map<number, MathleticsLeagueScore>();
    for (const s of scores) {
      const match =
        (s.username || "").trim().toLowerCase() === myUsername ||
        (profile.id && s.userId === profile.id);
      if (match) {
        const existing = map.get(s.dayNumber);
        if (!existing || s.points > existing.points) {
          map.set(s.dayNumber, s);
        }
      }
    }
    return map;
  }, [scores, myUsername, profile.id]);

  const maxScoredDay = useMemo(() => {
    let max = 1;
    for (const s of scores) {
      if (s.dayNumber > max) max = s.dayNumber;
    }
    return max;
  }, [scores]);

  const rawUnlockedUpToDay = Number(
    league.unlockedUpToDay || (league.dailySeedMap as any)?._unlockedUpToDay || 1
  );

  const unlockedUpToDay = useMemo(() => {
    if (isSprintDuel) return 1;
    if (league.attemptPolicy === "flexible") return league.durationDays;
    if (league.attemptPolicy === "strict") {
      return Math.max(rawUnlockedUpToDay, status.dayNumber, maxScoredDay);
    }
    return Math.max(rawUnlockedUpToDay, maxScoredDay);
  }, [isSprintDuel, league.attemptPolicy, league.durationDays, rawUnlockedUpToDay, status.dayNumber, maxScoredDay]);

  const isPacedByHostOrSchedule =
    !isSprintDuel && (league.attemptPolicy === "host_controlled" || league.attemptPolicy === "strict");

  // Next uncompleted day for sequential Marathon progression
  const nextUncompletedDay = useMemo(() => {
    for (let day = 1; day <= league.durationDays; day++) {
      if (!myScoresByDay.has(day)) return day;
    }
    return null;
  }, [league.durationDays, myScoresByDay]);

  const isNextDayLockedByHost = Boolean(
    isPacedByHostOrSchedule && nextUncompletedDay && nextUncompletedDay > unlockedUpToDay
  );

  const displayDayNumber = nextUncompletedDay ?? Math.min(league.durationDays, Math.max(status.dayNumber, maxScoredDay));

  // Host verification
  const isCreator = useMemo(() => {
    const cleanUser = myUsername;
    const creatorUser = (league.creatorName || "").trim().toLowerCase();
    if (creatorUser && cleanUser && creatorUser === cleanUser) return true;
    if (league.creatorId && profile.id && league.creatorId === profile.id) return true;
    return false;
  }, [league.creatorName, league.creatorId, myUsername, profile.id]);

  const toggleParticipantExpanded = useCallback((key: string) => {
    setExpandedParticipants((prev) => ({
      ...prev,
      [key]: !prev[key],
    }));
  }, []);

  async function handleUnlockDay(targetDay: number) {
    if (isUpdatingLeague) return;
    setIsUpdatingLeague(true);
    try {
      const updatedSeedMap: Record<string, any> = {
        ...(league.dailySeedMap || {}),
        _unlockedUpToDay: targetDay,
      };
      const updatedLeague: MathleticsLeague = {
        ...league,
        unlockedUpToDay: targetDay,
        dailySeedMap: updatedSeedMap,
      };
      setLeague(updatedLeague);
      saveLocalMathleticsLeague(updatedLeague);

      await fetch("/api/mathletics/league", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code: league.code,
          unlockedUpToDay: targetDay,
          dailySeedMap: updatedSeedMap,
        }),
      });
      setAttemptFeedback(`Day ${targetDay} unlocked for all scholars in this league.`);
    } catch {
      // Stored locally
    } finally {
      setIsUpdatingLeague(false);
    }
  }

  async function handleAddExtraDays(count: number) {
    if (isUpdatingLeague) return;
    setIsUpdatingLeague(true);
    try {
      const newDuration = league.durationDays + count;
      const updatedSeedMap: Record<string, any> = { ...(league.dailySeedMap || {}) };
      for (let d = league.durationDays + 1; d <= newDuration; d++) {
        if (!updatedSeedMap[`day_${d}`]) {
          const extraMap = generateDailyMathleticsQuestions(
            1,
            league.questionsPerDay || 10,
            league.difficulty || "random",
            league.category || "all",
            `${league.code}_DAY_${d}`
          );
          updatedSeedMap[`day_${d}`] = extraMap["day_1"] || [];
        }
      }
      const updatedLeague: MathleticsLeague = {
        ...league,
        format: "marathon",
        durationDays: newDuration,
        dailySeedMap: updatedSeedMap,
      };
      setLeague(updatedLeague);
      saveLocalMathleticsLeague(updatedLeague);

      await fetch("/api/mathletics/league", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code: league.code,
          extraDrops: count,
          newDuration,
          attemptPolicy: league.attemptPolicy,
          dailySeedMap: updatedSeedMap,
        }),
      });
      setAttemptFeedback(`Added ${count} extra day${count > 1 ? "s" : ""}. Tournament expanded to ${newDuration} days.`);
    } catch {
      // Stored locally
    } finally {
      setIsUpdatingLeague(false);
    }
  }

  async function handleDeleteLeague() {
    const message = isCreator
      ? `Permanently delete "${league.title}"? This will remove the tournament and its standings for all scholars.`
      : `Remove "${league.title}" from your leagues?`;
    if (!confirm(message)) return;

    removeLocalMathleticsLeague(league.code);
    try {
      const q = new URLSearchParams({ code: league.code });
      if (profile.id) q.set("userId", profile.id);
      if (profile.username) q.set("username", profile.username);
      await fetch(`/api/mathletics/league?${q.toString()}`, { method: "DELETE" });
    } catch {}
    router.push("/games/mathletics");
  }

  // Start Sprint Round
  function handleStartSprint(dayNumber: number = nextUncompletedDay ?? status.dayNumber) {
    if (isPacedByHostOrSchedule && dayNumber > unlockedUpToDay) {
      setAttemptFeedback(`Day ${dayNumber} is locked. Awaiting the Host to unlock this round.`);
      return;
    }

    if (myScoresByDay.has(dayNumber)) {
      setAttemptFeedback(
        isSprintDuel
          ? "You have already completed this Sprint Duel. Scores are locked to preserve competitive fairness."
          : `You have already completed Day ${dayNumber}. Scores are locked.`
      );
      return;
    }

    if (!isSprintDuel && dayNumber > 1 && !myScoresByDay.has(dayNumber - 1)) {
      setAttemptFeedback(`Day ${dayNumber} unlocks after you complete Day ${dayNumber - 1}.`);
      return;
    }

    const roundQuestions = getQuestionsForMathleticsLeagueDay(league, dayNumber);
    setActiveDay(dayNumber);
    setQuestions(roundQuestions);
    setCurrentIndex(0);
    setSelectedOption(null);
    setIsAnswerRevealed(false);
    setUserAnswers([]);
    setRoundAgilityScore(0);
    setTimeLeft(questionTimeLimit);
    setIsTimerActive(true);
    setAttemptFeedback("");
    if (typeof window !== "undefined") {
      try {
        localStorage.setItem(
          `fey_math_league_in_flight_${league.code}`,
          JSON.stringify({
            dayNumber,
            startTime: Date.now(),
            questionStartedAt: Date.now(),
            questionTimeLimit,
            questionIds: roundQuestions.map((q) => q.id),
            answers: [],
          })
        );
      } catch {}
    }
    setPhase("playing");
  }

  function persistMathInFlight(
    nextAnswers: Array<{
      question: MathleticsQuestion;
      selected: number;
      isCorrect: boolean;
      timeSpentSeconds: number;
      bonusPoints: number;
    }>,
    nextAgility: number
  ) {
    if (typeof window === "undefined") return;
    try {
      const key = `fey_math_league_in_flight_${league.code}`;
      const raw = localStorage.getItem(key);
      if (raw) {
        const parsed = JSON.parse(raw);
        parsed.answers = nextAnswers.map((a) => ({
          questionId: a.question.id,
          selected: a.selected,
          isCorrect: a.isCorrect,
          timeSpentSeconds: a.timeSpentSeconds,
          bonusPoints: a.bonusPoints,
        }));
        localStorage.setItem(key, JSON.stringify(parsed));
      }
      // Background server checkpoint so cross-device/incognito replays are blocked
      if (nextAnswers.length > 0) {
        const correctNow = nextAnswers.filter((a) => a.isCorrect).length;
        const durationNow = nextAnswers.reduce((s, a) => s + (a.timeSpentSeconds || 0), 0);
        fetch("/api/mathletics/league/score", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            leagueCode: league.code,
            userId: myUserId,
            username: profile.username || "Scholar",
            avatar: profile.avatar || "/avatars/avatar-scholar.svg",
            dayNumber: activeDay,
            score: correctNow,
            totalQuestions: nextAnswers.length,
            agilityScore: nextAgility,
            points: nextAgility,
            durationSeconds: durationNow,
            questionResults: nextAnswers.map((a) => ({
              questionId: a.question.id,
              correct: a.isCorrect,
              selected: a.selected,
              timeSpentSeconds: a.timeSpentSeconds,
            })),
            leagueTitle: league.title,
            creatorName: league.creatorName,
            durationDays: league.durationDays,
            format: league.format,
            inProgress: true,
          }),
        }).catch(() => {});
      }
    } catch {}
  }

  // Timer countdown effect
  useEffect(() => {
    if (!isTimerActive || phase !== "playing") return;

    if (timeLeft <= 0) {
      handleTimeExpired();
      return;
    }

    const timer = setInterval(() => {
      setTimeLeft((prev) => prev - 1);
    }, 1000);

    return () => clearInterval(timer);
  }, [isTimerActive, timeLeft, phase]);

  function handleSelectOption(optionIndex: number) {
    if (isAnswerRevealed || selectedOption !== null) return;

    setIsTimerActive(false);
    setSelectedOption(optionIndex);
    setIsAnswerRevealed(true);

    const currentQ = questions[currentIndex];
    const isCorrect = optionIndex === currentQ.answer;
    const timeSpent = questionTimeLimit - timeLeft;

    let bonus = 0;
    let nextAgility = roundAgilityScore;
    if (isCorrect) {
      const speedRatio = Math.max(0, timeLeft / questionTimeLimit);
      bonus = Math.round(speedRatio * 50);
      nextAgility = roundAgilityScore + 100 + bonus;
      setRoundAgilityScore(nextAgility);
    }

    setUserAnswers((prev) => {
      const next = [
        ...prev,
        {
          question: currentQ,
          selected: optionIndex,
          isCorrect,
          timeSpentSeconds: timeSpent,
          bonusPoints: bonus,
        },
      ];
      persistMathInFlight(next, nextAgility);
      return next;
    });
  }

  function handleTimeExpired() {
    if (isAnswerRevealed) return;
    setIsTimerActive(false);
    setSelectedOption(-1);
    setIsAnswerRevealed(true);

    const currentQ = questions[currentIndex];
    setUserAnswers((prev) => {
      const next = [
        ...prev,
        {
          question: currentQ,
          selected: -1,
          isCorrect: false,
          timeSpentSeconds: questionTimeLimit,
          bonusPoints: 0,
        },
      ];
      persistMathInFlight(next, roundAgilityScore);
      return next;
    });
  }

  function handleNextQuestion() {
    if (currentIndex + 1 < questions.length) {
      setCurrentIndex((prev) => prev + 1);
      setSelectedOption(null);
      setIsAnswerRevealed(false);
      setTimeLeft(questionTimeLimit);
      setIsTimerActive(true);
      if (typeof window !== "undefined") {
        try {
          const key = `fey_math_league_in_flight_${league.code}`;
          const raw = localStorage.getItem(key);
          if (raw) {
            const parsed = JSON.parse(raw);
            parsed.questionStartedAt = Date.now();
            localStorage.setItem(key, JSON.stringify(parsed));
          }
        } catch {}
      }
    } else {
      finishSprintRound();
    }
  }

  // Complete round and submit score
  const finishSprintRound = useCallback(async () => {
    setIsTimerActive(false);
    setPhase("round_summary");
    if (typeof window !== "undefined") {
      try {
        localStorage.removeItem(`fey_math_league_in_flight_${league.code}`);
      } catch {}
    }

    const totalQuestions = questions.length || 10;
    const correctCount = userAnswers.filter((a) => a.isCorrect).length;
    const totalDuration = userAnswers.reduce((sum, a) => sum + (a.timeSpentSeconds || 0), 0);

    const xpEarned = correctCount * 15 + 25;
    addXP(xpEarned);

    if (correctCount >= 7) {
      try {
        confetti({
          particleCount: 50,
          spread: 60,
          origin: { y: 0.65 },
          colors: ["#7A1C2E", "#444E2C", "#A67C1E"],
        });
      } catch {}
    }

    // Submit to API
    setIsSubmittingScore(true);
    const scorePayload: MathleticsLeagueScore = {
      leagueCode: league.code,
      userId: myUserId,
      username: profile.username || "Scholar",
      avatar: profile.avatar || "/avatars/avatar-scholar.svg",
      dayNumber: activeDay,
      date: todayStr(),
      score: correctCount,
      totalQuestions,
      agilityScore: roundAgilityScore,
      points: roundAgilityScore,
      durationSeconds: totalDuration,
      questionResults: userAnswers.map((a) => ({
        questionId: a.question.id,
        correct: a.isCorrect,
        selected: a.selected,
        timeSpentSeconds: a.timeSpentSeconds,
      })),
    };

    // Save locally
    const storedRaw = localStorage.getItem(`fey_math_league_scores_${league.code}`);
    const localScores: MathleticsLeagueScore[] = storedRaw ? JSON.parse(storedRaw) : [];
    const updatedLocal = [...localScores.filter((s) => s.dayNumber !== activeDay), scorePayload];
    localStorage.setItem(`fey_math_league_scores_${league.code}`, JSON.stringify(updatedLocal));

    setScores((prev) => {
      const next = [...prev.filter((s) => s.dayNumber !== activeDay || s.username !== scorePayload.username), scorePayload];
      const curStatus = getMathleticsLeagueStatus(league.startDate, league.durationDays);
      setLeaderboard(aggregateMathleticsLeaderboard(next, curStatus.dayNumber));
      return next;
    });

    try {
      await fetch("/api/mathletics/league/score", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...scorePayload,
          leagueTitle: league.title,
          creatorName: league.creatorName,
          durationDays: league.durationDays,
          format: league.format,
        }),
      });
      fetchLeagueData();
    } catch (err) {
      console.warn("Failed to submit score to cloud (stored locally):", err);
    } finally {
      setIsSubmittingScore(false);
    }
  }, [questions, userAnswers, activeDay, league, myUserId, profile, roundAgilityScore, addXP, fetchLeagueData]);

  async function handleCopyShareLink() {
    const url = getMathleticsLeagueShareUrl(league);
    const ok = await copyTextToClipboard(url);
    if (ok) {
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2500);
    }
  }

  async function handleCopyProofCard() {
    setIsExportingCard(true);
    try {
      const totalQuestions = questions.length || 10;
      const correctCount = userAnswers.filter((a) => a.isCorrect).length;
      const pct = Math.round((correctCount / totalQuestions) * 100);

      const canvas = await generateMathleticsCardCanvas({
        score: correctCount,
        total: totalQuestions,
        pct,
        gradeLabel: pct >= 80 ? "Titan" : pct >= 60 ? "Mathlete" : "Scholar",
        author: profile.username || "Scholar",
        agilityScore: roundAgilityScore,
        xpEarned: correctCount * 15 + 25,
      });

      canvas.toBlob(async (blob) => {
        if (!blob) return;
        try {
          await navigator.clipboard.write([
            new ClipboardItem({ "image/png": blob }),
          ]);
          setCardCopied(true);
          setTimeout(() => setCardCopied(false), 2500);
        } catch {
          const dataUrl = canvas.toDataURL("image/png");
          const a = document.createElement("a");
          a.href = dataUrl;
          a.download = `fey-quant-league-${Date.now()}.png`;
          a.click();
        } finally {
          setIsExportingCard(false);
        }
      });
    } catch {
      setIsExportingCard(false);
    }
  }

  const currentQ = questions[currentIndex];
  const timerRatio = timeLeft / questionTimeLimit;
  const isTimeCritical = timeLeft <= Math.min(7, Math.round(questionTimeLimit * 0.25));

  return (
    <div className="min-h-full md:min-h-dvh py-8 px-4 sm:px-6 max-w-4xl mx-auto space-y-6">
      {/* ── TOP BREADCRUMB NAVIGATION ── */}
      <div className="flex items-center justify-between gap-4">
        <button
          onClick={() => (phase === "overview" ? router.push("/games/mathletics") : setPhase("overview"))}
          className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-dim)] hover:text-[var(--text)] transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>{phase === "overview" ? "Quant Arena" : "League Standings"}</span>
        </button>

        <div className="flex items-center gap-2">
          <span
            className="text-xs font-mono font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full border"
            style={{
              backgroundColor: isSprintDuel ? "rgba(122, 28, 46, 0.08)" : "rgba(68, 78, 44, 0.08)",
              borderColor: isSprintDuel ? "var(--terra)" : "var(--olive)",
              color: isSprintDuel ? "var(--terra)" : "var(--olive)",
            }}
          >
            {isSprintDuel
              ? "Sprint Duel"
              : `Drop ${nextUncompletedDay ?? league.durationDays}/${league.durationDays} · Day ${Math.max(1, status.elapsedDays)}`}
          </span>
          <span className="text-xs font-mono font-bold px-2 py-0.5 rounded-lg border surface text-[var(--text-dim)]" style={{ borderColor: "var(--border-dim)" }}>
            {league.code}
          </span>
          <button
            type="button"
            disabled={isUpdatingLeague || phase === "playing"}
            onClick={handleDeleteLeague}
            className="h-7 w-7 flex items-center justify-center rounded-lg border border-[var(--border-dim)] text-[var(--text-dim)] hover:text-rose-600 hover:border-rose-300/60 hover:bg-rose-500/10 cursor-pointer surface transition-all shrink-0 disabled:opacity-40"
            title={isCreator ? "Delete League" : "Remove League"}
            aria-label={isCreator ? "Delete League" : "Remove League"}
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* ═══════════════════════════════════════════════════════════════════
          PHASE 1: LEAGUE OVERVIEW & LEADERBOARD
      ═══════════════════════════════════════════════════════════════════ */}
      {phase === "overview" && (
        <motion.div initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
          {/* Hero Banner Card */}
          <div className="surface rounded-3xl p-6 sm:p-8 border shadow-xs" style={{ borderColor: "var(--border-dim)" }}>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6">
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <div
                    className="w-9 h-9 rounded-2xl flex items-center justify-center border"
                    style={{
                      backgroundColor: isSprintDuel ? "rgba(122, 28, 46, 0.1)" : "rgba(68, 78, 44, 0.1)",
                      borderColor: isSprintDuel ? "var(--terra)" : "var(--olive)",
                      color: isSprintDuel ? "var(--terra)" : "var(--olive)",
                    }}
                  >
                    {isSprintDuel ? <Swords className="w-4 h-4" /> : <Trophy className="w-4 h-4" />}
                  </div>
                  <span className="text-xs font-bold uppercase tracking-wider text-[var(--text-dim)]">
                    {isSprintDuel
                      ? "Head-to-Head Duel"
                      : `${league.durationDays}-Drop League · Day ${Math.max(1, status.elapsedDays)}`}
                  </span>
                </div>

                <h1 className="font-space text-2xl sm:text-3xl font-extrabold" style={{ color: "var(--text)" }}>
                  {league.title}
                </h1>

                <p className="text-xs sm:text-sm text-[var(--text-dim)] flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span>Host: <strong>{league.creatorName}</strong></span>
                  <span>•</span>
                  <span>10 Questions ({questionTimeLimit}s Sprint)</span>
                  <span>•</span>
                  <span className="capitalize">{league.difficulty} Difficulty</span>
                  <span>•</span>
                  <span>{leaderboard.length} Scholars Contending</span>
                </p>
              </div>

              {/* Action Button */}
              <div className="flex flex-col gap-2 shrink-0">
                {nextUncompletedDay === null ? (
                  <div className="p-3 rounded-2xl border text-center text-xs" style={{ borderColor: "var(--olive)", backgroundColor: "rgba(68, 78, 44, 0.06)" }}>
                    <div className="font-bold flex items-center justify-center gap-1.5" style={{ color: "var(--olive)" }}>
                      <CheckCircle2 className="w-4 h-4" />
                      <span>{isSprintDuel ? "Duel Completed" : `All ${league.durationDays} Drops Completed`}</span>
                    </div>
                    <div className="text-[11px] text-[var(--text-dim)] mt-0.5">
                      {isSprintDuel
                        ? `Your Score: ${myScoresByDay.get(1)?.points || 0} pts`
                        : `${myScoresByDay.size} of ${league.durationDays} Drops Finished`}
                    </div>
                  </div>
                ) : isNextDayLockedByHost ? (
                  isCreator ? (
                    <button
                      type="button"
                      disabled={isUpdatingLeague}
                      onClick={() => handleUnlockDay(nextUncompletedDay)}
                      className="px-6 py-3.5 rounded-2xl font-bold text-xs sm:text-sm text-white shadow-sm flex items-center justify-center gap-2 transition-all active:scale-95 cursor-pointer"
                      style={{ backgroundColor: "var(--olive)" }}
                    >
                      <ShieldCheck className="w-4 h-4" />
                      <span>Unlock Drop {nextUncompletedDay}</span>
                    </button>
                  ) : (
                    <div className="p-3 rounded-2xl border text-center text-xs" style={{ borderColor: "var(--border-dim)", backgroundColor: "var(--surface)" }}>
                      <div className="font-bold flex items-center justify-center gap-1.5 text-[var(--text-dim)]">
                        <Lock className="w-3.5 h-3.5" />
                        <span>Drop {nextUncompletedDay} Locked</span>
                      </div>
                      <div className="text-[11px] text-[var(--text-dim)] mt-0.5">
                        Awaiting Host to unlock Drop {nextUncompletedDay}
                      </div>
                    </div>
                  )
                ) : (
                  <button
                    onClick={() => handleStartSprint(nextUncompletedDay)}
                    className="px-6 py-3.5 rounded-2xl font-bold text-xs sm:text-sm text-white shadow-sm flex items-center justify-center gap-2 transition-all active:scale-95 cursor-pointer"
                    style={{ backgroundColor: "var(--terra)" }}
                  >
                    <span>{isSprintDuel ? "Play Sprint Duel" : `Play Drop ${nextUncompletedDay}`}</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={handleCopyShareLink}
                  className="px-4 py-2.5 rounded-2xl border text-xs font-semibold flex items-center justify-center gap-1.5 surface transition-colors cursor-pointer"
                  style={{ borderColor: "var(--border-dim)", color: "var(--text)" }}
                >
                  {copiedLink ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                      <span className="text-emerald-600">Challenge Link Copied</span>
                    </>
                  ) : (
                    <>
                      <Share2 className="w-3.5 h-3.5" />
                      <span>Invite Friends</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {attemptFeedback && (
              <div className="mt-4 p-3 rounded-xl border text-xs font-medium" style={{ borderColor: "var(--gold)", backgroundColor: "rgba(166, 124, 30, 0.08)", color: "var(--text)" }}>
                {attemptFeedback}
              </div>
            )}
          </div>

          {/* ── MARATHON SPRINT SCHEDULE & HOST CONTROLS ── */}
          {!isSprintDuel && (
            <div className="surface rounded-3xl p-6 sm:p-8 border shadow-xs space-y-5" style={{ borderColor: "var(--border-dim)" }}>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b pb-4" style={{ borderColor: "var(--border-dim)" }}>
                <div className="flex items-center gap-2.5">
                  <Calendar className="w-5 h-5" style={{ color: "var(--terra)" }} />
                  <div>
                    <h2 className="font-space text-lg font-bold" style={{ color: "var(--text)" }}>
                      League Drops ({league.durationDays} {league.durationDays === 1 ? "Drop" : "Drops"} · Day {Math.max(1, status.elapsedDays)})
                    </h2>
                    <p className="text-xs text-[var(--text-dim)]">
                      Complete each 10-question calculation drop sequentially.
                    </p>
                  </div>
                </div>
                <span
                  className="text-xs font-mono font-bold px-3 py-1 rounded-full border w-fit"
                  style={{
                    color: "var(--olive)",
                    borderColor: "rgba(68, 78, 44, 0.25)",
                    backgroundColor: "rgba(68, 78, 44, 0.08)",
                  }}
                >
                  {myScoresByDay.size} / {league.durationDays} Drops Finished
                </span>
              </div>

              {/* Host Controls */}
              {isCreator && (
                <div
                  className="p-3.5 rounded-2xl border flex flex-col md:flex-row md:items-center justify-between gap-3"
                  style={{
                    borderColor: "rgba(68, 78, 44, 0.3)",
                    backgroundColor: "rgba(68, 78, 44, 0.06)",
                  }}
                >
                  <div className="flex items-center gap-2.5">
                    <div
                      className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0"
                      style={{ backgroundColor: "rgba(68, 78, 44, 0.15)", color: "var(--olive)" }}
                    >
                      <Crown className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="text-xs font-bold flex items-center gap-1.5" style={{ color: "var(--text)" }}>
                        <span>Host Controls</span>
                      </div>
                      <p className="text-[11px] text-[var(--text-dim)]">
                        Unlock upcoming drops for contenders or add extra drops to keep the league going.
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 flex-wrap">
                    {unlockedUpToDay < league.durationDays && (
                      <button
                        type="button"
                        onClick={() => handleUnlockDay(unlockedUpToDay + 1)}
                        disabled={isUpdatingLeague}
                        className="px-3 py-1.5 rounded-xl text-xs font-bold text-white transition-all cursor-pointer shadow-2xs disabled:opacity-50"
                        style={{ backgroundColor: "var(--olive)" }}
                      >
                        Unlock Drop {unlockedUpToDay + 1}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleAddExtraDays(1)}
                      disabled={isUpdatingLeague}
                      className="px-3 py-1.5 rounded-xl text-xs font-bold border surface transition-all cursor-pointer disabled:opacity-50"
                      style={{ borderColor: "var(--border-dim)", color: "var(--text)" }}
                    >
                      +1 Drop
                    </button>
                    <button
                      type="button"
                      onClick={() => handleAddExtraDays(3)}
                      disabled={isUpdatingLeague}
                      className="px-3 py-1.5 rounded-xl text-xs font-bold border surface transition-all cursor-pointer disabled:opacity-50"
                      style={{ borderColor: "var(--border-dim)", color: "var(--text)" }}
                    >
                      +3 Drops
                    </button>
                  </div>
                </div>
              )}

              {/* Drop Cards Browser (Focus Window + Collapsible Archive for > 6 drops) */}
              <DropsBrowser
                totalDrops={league.durationDays}
                getDropState={(dayNum): DropFilterState => {
                  const isDone = myScoresByDay.has(dayNum);
                  const isHostLocked = isPacedByHostOrSchedule && dayNum > unlockedUpToDay;
                  const isNext = !isDone && !isHostLocked && (dayNum === 1 || myScoresByDay.has(dayNum - 1));
                  if (isNext) return "active";
                  if (isDone) return "completed";
                  return "locked";
                }}
                renderDropCard={(dayNum) => {
                  const score = myScoresByDay.get(dayNum);
                  const isDone = Boolean(score);
                  const isHostLocked = isPacedByHostOrSchedule && dayNum > unlockedUpToDay;
                  const isNext = !isDone && !isHostLocked && (dayNum === 1 || myScoresByDay.has(dayNum - 1));

                  return (
                    <div
                      key={dayNum}
                      className={cn(
                        "p-4 rounded-2xl border transition-all flex flex-col justify-between min-h-[140px]",
                        isDone
                          ? "border-[var(--olive)]/35 bg-[var(--olive)]/5"
                          : isNext
                          ? "border-[var(--terra)]/60 bg-[var(--terra)]/5 shadow-2xs"
                          : "border-[var(--border-dim)] opacity-75"
                      )}
                    >
                      <div className="space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-space font-bold text-sm" style={{ color: "var(--text)" }}>
                            Drop {dayNum}
                          </span>
                          {isDone ? (
                            <span className="inline-flex items-center gap-1 text-[10px] font-mono font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-500/15 px-2 py-0.5 rounded-full border border-emerald-500/30">
                              <CheckCircle2 className="w-3 h-3" /> Completed
                            </span>
                          ) : isNext ? (
                            <span
                              className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full border"
                              style={{
                                color: "var(--terra)",
                                backgroundColor: "rgba(122, 28, 46, 0.12)",
                                borderColor: "rgba(122, 28, 46, 0.3)",
                              }}
                            >
                              Ready to Play
                            </span>
                          ) : isHostLocked ? (
                            <span className="inline-flex items-center gap-1 text-[10px] font-mono text-[var(--text-dim)] px-2 py-0.5 rounded-full border" style={{ borderColor: "var(--border-dim)" }}>
                              <Lock className="w-2.5 h-2.5" /> Locked by Host
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-[10px] font-mono text-[var(--text-dim)] px-2 py-0.5 rounded-full border" style={{ borderColor: "var(--border-dim)" }}>
                              <Lock className="w-2.5 h-2.5" /> Locked
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-[var(--text-dim)]">
                          10 Questions · {questionTimeLimit}s Sprint
                        </div>
                      </div>

                      <div className="pt-3">
                        {isDone && score ? (
                          <div className="flex items-center justify-between px-3 py-2 rounded-xl border surface text-xs font-mono" style={{ borderColor: "var(--border-dim)" }}>
                            <span className="text-[var(--text-dim)]">
                              Score: <strong style={{ color: "var(--text)" }}>{score.score}/{score.totalQuestions || 10}</strong>
                            </span>
                            <span className="font-bold" style={{ color: "var(--olive)" }}>
                              {score.points} pts
                            </span>
                          </div>
                        ) : isHostLocked ? (
                          isCreator ? (
                            <button
                              type="button"
                              disabled={isUpdatingLeague}
                              onClick={() => handleUnlockDay(dayNum)}
                              className="w-full py-2 rounded-xl border text-xs font-bold transition-all cursor-pointer text-center"
                              style={{ borderColor: "var(--olive)", color: "var(--olive)" }}
                            >
                              Unlock Drop {dayNum}
                            </button>
                          ) : (
                            <div className="text-[11px] text-[var(--text-dim)] font-mono py-1">
                              Awaiting Host to unlock Drop {dayNum}
                            </div>
                          )
                        ) : isNext ? (
                          <button
                            type="button"
                            onClick={() => handleStartSprint(dayNum)}
                            className="w-full py-2.5 rounded-xl text-xs font-bold text-white cursor-pointer transition-all shadow-2xs text-center"
                            style={{ backgroundColor: "var(--terra)" }}
                          >
                            Play Drop {dayNum}
                          </button>
                        ) : (
                          <div className="text-[11px] text-[var(--text-dim)] font-mono py-1">
                            Unlocks after Drop {dayNum - 1}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                }}
              />
            </div>
          )}

          {/* Leaderboard Table Card */}
          <div className="surface rounded-3xl p-4 sm:p-8 border shadow-xs" style={{ borderColor: "var(--border-dim)" }}>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-6">
              <div>
                <div className="flex items-center gap-2.5">
                  <Trophy className="w-5 h-5" style={{ color: "var(--gold)" }} />
                  <h2 className="font-space text-lg font-bold" style={{ color: "var(--text)" }}>
                    Live Standings
                  </h2>
                </div>
                {!isSprintDuel && (
                  <p className="text-xs text-[var(--text-dim)] mt-0.5">
                    Select any scholar to view their day-by-day sprint breakdown
                  </p>
                )}
              </div>
              <span className="text-xs font-mono font-semibold text-[var(--text-dim)]">
                Ranked by Agility Points
              </span>
            </div>

            {leaderboard.length === 0 ? (
              <div className="text-center py-10 space-y-2">
                <Users className="w-8 h-8 mx-auto text-[var(--text-dim)] opacity-50" />
                <p className="text-xs text-[var(--text-dim)]">
                  No scholars have run the sprint yet. Be the first to set the benchmark!
                </p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {leaderboard.map((entry) => {
                  const isUser =
                    (entry.username || "").trim().toLowerCase() === myUsername ||
                    (profile.id && entry.userId === profile.id);
                  const participantKey = (entry.username || entry.userId || "scholar").trim().toLowerCase();
                  const isExpanded = Boolean(expandedParticipants[participantKey]);

                  let rankColor = "var(--text-dim)";
                  if (entry.rank === 1) rankColor = "var(--gold)";
                  else if (entry.rank === 2) rankColor = "#A0A0A0";
                  else if (entry.rank === 3) rankColor = "#CD7F32";

                  return (
                    <div
                      key={participantKey}
                      className={cn(
                        "rounded-2xl border transition-all overflow-hidden",
                        isUser ? "bg-[var(--surface-hover)]" : "surface"
                      )}
                      style={{ borderColor: isUser ? "var(--olive)" : "var(--border-dim)" }}
                    >
                      <button
                        type="button"
                        onClick={() => !isSprintDuel && toggleParticipantExpanded(participantKey)}
                        className={cn(
                          "w-full p-3.5 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2.5 gap-y-2.5 sm:flex sm:items-center sm:justify-between sm:gap-4 text-left transition-colors",
                          !isSprintDuel ? "cursor-pointer hover:bg-[var(--surface-hover)]" : "cursor-default"
                        )}
                      >
                        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 sm:order-1 sm:flex-1">
                          <span className="w-7 font-mono font-bold text-sm text-center shrink-0" style={{ color: rankColor }}>
                            #{entry.rank}
                          </span>

                          <div className="min-w-0 flex-1">
                            <div className="font-bold text-sm flex items-center gap-2 min-w-0" style={{ color: "var(--text)" }}>
                              <span className="truncate">{entry.username}</span>
                              {isUser && (
                                <span
                                  className="text-[10px] px-1.5 py-0.2 rounded font-bold uppercase tracking-wider text-white shrink-0"
                                  style={{ backgroundColor: "var(--terra)" }}
                                >
                                  You
                                </span>
                              )}
                            </div>
                            <div className="text-xs text-[var(--text-dim)] truncate">
                              {entry.totalCorrect} / {entry.totalQuestions} Correct
                              {!isSprintDuel && ` · ${entry.daysCompleted} of ${league.durationDays} Days`}
                            </div>
                          </div>
                        </div>

                        <div className="col-span-2 row-start-2 flex items-center justify-between flex-wrap gap-2 pt-2.5 border-t border-[var(--border-dim)]/50 sm:order-2 sm:border-t-0 sm:pt-0 sm:flex-col sm:items-end sm:justify-center sm:gap-0.5 sm:shrink-0 sm:text-right">
                          <div className="text-xs sm:text-sm font-bold font-mono flex items-center flex-wrap gap-1.5 sm:gap-2 sm:justify-end">
                            <span className="whitespace-nowrap" style={{ color: "var(--text)" }}>
                              {entry.totalCorrect}/{entry.totalQuestions} ({Math.round((entry.totalCorrect / (entry.totalQuestions || 1)) * 100)}%)
                            </span>
                            <span
                              className="px-2 py-0.5 rounded-md text-[11px] sm:text-xs font-bold border whitespace-nowrap"
                              style={{
                                color: "var(--terra)",
                                backgroundColor: "rgba(122, 28, 46, 0.08)",
                                borderColor: "rgba(122, 28, 46, 0.25)",
                              }}
                            >
                              {entry.totalPoints} agility pts
                            </span>
                          </div>
                          <div className="text-[10px] sm:text-[11px] text-[var(--text-dim)] shrink-0">
                            {isSprintDuel
                              ? "Sprint Score & Speed Agility"
                              : `${entry.daysCompleted} of ${league.durationDays} Days Completed`}
                          </div>
                        </div>

                        {!isSprintDuel && (
                          <ChevronDown
                            className={cn(
                              "col-start-2 row-start-1 justify-self-end sm:order-3 w-4 h-4 text-[var(--text-dim)] transition-transform duration-200 shrink-0",
                              isExpanded ? "rotate-180" : ""
                            )}
                          />
                        )}
                      </button>

                      {!isSprintDuel && isExpanded && (
                        <div
                          className="border-t px-4 py-3 grid grid-cols-2 sm:grid-cols-4 gap-2"
                          style={{ borderColor: "var(--border-dim)" }}
                        >
                          {Array.from({ length: league.durationDays }, (_, i) => i + 1).map((dayNum) => {
                            const dayStats = entry.dailyBreakdown?.[dayNum];
                            return (
                              <div
                                key={dayNum}
                                className="p-2.5 rounded-xl border text-xs surface"
                                style={{ borderColor: dayStats ? "rgba(68, 78, 44, 0.35)" : "var(--border-dim)" }}
                              >
                                <div className="flex items-center justify-between font-mono text-[11px] text-[var(--text-dim)] mb-1">
                                  <span>Day {dayNum}</span>
                                  {dayStats && <CheckCircle2 className="w-3 h-3" style={{ color: "var(--olive)" }} />}
                                </div>
                                {dayStats ? (
                                  <div className="flex items-baseline justify-between gap-1">
                                    <span className="font-bold" style={{ color: "var(--text)" }}>
                                      {dayStats.score}/{dayStats.totalQuestions || 10}
                                    </span>
                                    <span className="font-mono font-bold text-[11px]" style={{ color: "var(--terra)" }}>
                                      {dayStats.points} pts
                                    </span>
                                  </div>
                                ) : (
                                  <div className="text-[11px] text-[var(--text-dim)] opacity-60">Pending</div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </motion.div>
      )}

      {/* ═══════════════════════════════════════════════════════════════════
          PHASE 2: PLAYING QUESTION SPRINT
      ═══════════════════════════════════════════════════════════════════ */}
      {phase === "playing" && currentQ && (
        <motion.div
          key={currentQ.id}
          initial={{ opacity: 0, x: 20 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -20 }}
          className="space-y-6"
        >
          {/* Progress & Countdown Header */}
          <div className="flex items-center justify-between gap-4">
            <div>
              <div className="text-xs uppercase tracking-wider font-semibold" style={{ color: "var(--olive)" }}>
                Question {currentIndex + 1} of {questions.length}
              </div>
              <div className="text-sm font-semibold mt-0.5 text-[var(--text-dim)]">
                {currentQ.category} · <span className="capitalize">{currentQ.difficulty}</span>
              </div>
            </div>

            <div
              className="flex items-center gap-2 px-3 py-1.5 rounded-full border transition-colors"
              style={{
                backgroundColor: isTimeCritical ? "rgba(181, 58, 58, 0.12)" : "var(--surface)",
                borderColor: isTimeCritical ? "var(--red)" : "var(--border-dim)",
                color: isTimeCritical ? "var(--red)" : "var(--text)",
              }}
            >
              <Timer className={`w-4 h-4 ${isTimeCritical ? "animate-pulse" : ""}`} />
              <span className="font-mono font-bold text-sm">{timeLeft}s</span>
            </div>
          </div>

          {/* Countdown Progress Bar */}
          <div className="w-full h-1.5 rounded-full overflow-hidden surface">
            <div
              className="h-full transition-all duration-1000 ease-linear rounded-full"
              style={{
                width: `${timerRatio * 100}%`,
                backgroundColor: isTimeCritical ? "var(--red)" : "var(--olive)",
              }}
            />
          </div>

          {/* Question Card */}
          <div className="surface rounded-3xl p-6 sm:p-10 border shadow-xs" style={{ borderColor: "var(--border-dim)" }}>
            <div className="text-lg sm:text-2xl font-serif font-medium leading-relaxed mb-8" style={{ color: "var(--text)" }}>
              <MathView>{currentQ.question}</MathView>
            </div>

            {/* 4 Multiple Choice Options */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-6">
              {currentQ.options.map((opt, idx) => {
                const isSelected = selectedOption === idx;
                const isCorrect = idx === currentQ.answer;

                let buttonBg = "var(--surface)";
                let buttonBorder = "var(--border-dim)";
                let textColor = "var(--text)";

                if (isAnswerRevealed) {
                  if (isCorrect) {
                    buttonBg = "rgba(68, 78, 44, 0.14)";
                    buttonBorder = "var(--olive)";
                    textColor = "var(--olive)";
                  } else if (isSelected) {
                    buttonBg = "rgba(181, 58, 58, 0.12)";
                    buttonBorder = "var(--red)";
                    textColor = "var(--red)";
                  }
                } else if (isSelected) {
                  buttonBg = "rgba(122, 28, 46, 0.08)";
                  buttonBorder = "var(--terra)";
                }

                return (
                  <button
                    key={idx}
                    onClick={() => handleSelectOption(idx)}
                    disabled={isAnswerRevealed}
                    className="p-4 rounded-2xl border text-left font-serif transition-all flex items-center justify-between group disabled:cursor-default active:scale-[0.99] cursor-pointer"
                    style={{
                      backgroundColor: buttonBg,
                      borderColor: buttonBorder,
                      color: textColor,
                    }}
                  >
                    <div className="flex items-center gap-3">
                      <span
                        className="w-6 h-6 rounded-full border text-xs flex items-center justify-center font-sans font-bold flex-shrink-0"
                        style={{ borderColor: buttonBorder }}
                      >
                        {String.fromCharCode(65 + idx)}
                      </span>
                      <span className="text-base sm:text-lg">
                        <MathView>{opt}</MathView>
                      </span>
                    </div>

                    {isAnswerRevealed && isCorrect && (
                      <CheckCircle2 className="w-5 h-5 flex-shrink-0" style={{ color: "var(--olive)" }} />
                    )}
                    {isAnswerRevealed && isSelected && !isCorrect && (
                      <XCircle className="w-5 h-5 flex-shrink-0" style={{ color: "var(--red)" }} />
                    )}
                  </button>
                );
              })}
            </div>

            {/* Socratic Shortcut Box (shown after answer) */}
            <AnimatePresence>
              {isAnswerRevealed && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: "auto" }}
                  exit={{ opacity: 0, height: 0 }}
                  className="rounded-2xl p-4 sm:p-5 border mb-6"
                  style={{
                    backgroundColor: "rgba(68, 78, 44, 0.05)",
                    borderColor: "var(--olive)",
                  }}
                >
                  <div className="flex items-center gap-2 mb-2 font-bold text-xs uppercase tracking-wider" style={{ color: "var(--olive)" }}>
                    <Sparkles className="w-4 h-4" />
                    <span>The Feynman Shortcut</span>
                  </div>
                  <div className="text-xs sm:text-sm leading-relaxed" style={{ color: "var(--text)" }}>
                    <MathView>{currentQ.explanation}</MathView>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Next Question CTA */}
            {isAnswerRevealed && (
              <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="flex justify-end">
                <button
                  onClick={handleNextQuestion}
                  className="px-6 py-2.5 rounded-xl font-bold text-sm text-white shadow-xs flex items-center gap-2 transition-all active:scale-95 cursor-pointer"
                  style={{ backgroundColor: "var(--terra)" }}
                >
                  <span>{currentIndex + 1 < questions.length ? "Next Question" : "See Results"}</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              </motion.div>
            )}
          </div>
        </motion.div>
      )}

      {/* ═══════════════════════════════════════════════════════════════════
          PHASE 3: ROUND SUMMARY
      ═══════════════════════════════════════════════════════════════════ */}
      {phase === "round_summary" && (
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
          <PostGameFriendStreakModal
            preferredSource="Quant"
            fallbackReminder={{
              context: "league",
              userId: profile?.id || "local-scholar",
              streak: streak?.current ?? 0,
              categories: settings?.favoriteCategories?.length ? settings.favoriteCategories : settings?.enabledCategories,
            }}
          />
          <div className="surface rounded-3xl p-6 sm:p-10 border shadow-xs" style={{ borderColor: "var(--border-dim)" }}>
            <div className="text-center max-w-md mx-auto mb-8">
              <span
                className="text-xs font-bold uppercase tracking-widest px-3 py-1 rounded-full border mb-3 inline-block"
                style={{
                  backgroundColor: "rgba(166, 124, 30, 0.1)",
                  borderColor: "var(--gold)",
                  color: "var(--gold)",
                }}
              >
                Sprint Complete
              </span>

              <div className="font-space text-6xl sm:text-7xl font-bold my-2" style={{ color: "var(--terra)" }}>
                {userAnswers.filter((a) => a.isCorrect).length}
                <span className="text-3xl sm:text-4xl text-[var(--text-dim)]">
                  /{questions.length}
                </span>
              </div>

              <div className="text-lg font-bold" style={{ color: "var(--text)" }}>
                {Math.round((userAnswers.filter((a) => a.isCorrect).length / (questions.length || 1)) * 100)}% Accuracy
              </div>
              <div className="text-xs mt-1 text-[var(--text-dim)]">
                Agility Score Earned: <strong className="font-mono" style={{ color: "var(--text)" }}>{roundAgilityScore} pts</strong>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex flex-col sm:flex-row items-center justify-center gap-3 mb-10">
              <button
                onClick={() => setPhase("overview")}
                className="w-full sm:w-auto px-6 py-3 rounded-2xl font-bold text-sm text-white shadow-xs flex items-center justify-center gap-2 transition-all active:scale-95 cursor-pointer"
                style={{ backgroundColor: "var(--terra)" }}
              >
                <Trophy className="w-4 h-4" />
                <span>View Standings</span>
              </button>

              <button
                onClick={handleCopyShareLink}
                className="w-full sm:w-auto px-5 py-3 rounded-2xl font-bold text-sm border flex items-center justify-center gap-2 transition-all surface cursor-pointer hover:border-[var(--text-dim)]"
                style={{ borderColor: "var(--border-dim)", color: "var(--text)" }}
              >
                {copiedLink ? <Check className="w-4 h-4 text-emerald-600" /> : <Share2 className="w-4 h-4" />}
                <span>{copiedLink ? "Link Copied" : "Challenge a Friend"}</span>
              </button>

              <button
                onClick={handleCopyProofCard}
                disabled={isExportingCard}
                className="w-full sm:w-auto px-5 py-3 rounded-2xl font-bold text-sm border flex items-center justify-center gap-2 transition-all surface cursor-pointer hover:border-[var(--text-dim)]"
                style={{ borderColor: "var(--border-dim)", color: "var(--text)" }}
              >
                {cardCopied ? <Check className="w-4 h-4 text-emerald-600" /> : <Download className="w-4 h-4" />}
                <span>{cardCopied ? "Proof Card Copied" : "Share Proof Card"}</span>
              </button>
            </div>

            {/* Review Question Breakdown */}
            <div className="border-t pt-8" style={{ borderColor: "var(--border-dim)" }}>
              <h3 className="font-space font-bold text-lg mb-4" style={{ color: "var(--text)" }}>
                Round Review &amp; Socratic Shortcuts
              </h3>

              <div className="space-y-4">
                {userAnswers.map((ans, idx) => (
                  <div
                    key={idx}
                    className="p-4 rounded-2xl border"
                    style={{
                      backgroundColor: ans.isCorrect ? "rgba(68, 78, 44, 0.04)" : "rgba(181, 58, 58, 0.04)",
                      borderColor: ans.isCorrect ? "var(--olive)" : "var(--red)",
                    }}
                  >
                    <div className="flex items-start justify-between gap-4 mb-2">
                      <div className="text-sm font-bold font-serif" style={{ color: "var(--text)" }}>
                        <span className="font-sans mr-2 text-xs text-[var(--text-dim)]">Q{idx + 1}.</span>
                        <MathView>{ans.question.question}</MathView>
                      </div>
                      <span
                        className="text-xs font-bold px-2 py-0.5 rounded-full flex-shrink-0"
                        style={{
                          backgroundColor: ans.isCorrect ? "var(--olive)" : "var(--red)",
                          color: "#FFF",
                        }}
                      >
                        {ans.isCorrect ? `+${100 + ans.bonusPoints} pts` : "Missed"}
                      </span>
                    </div>

                    <div className="text-xs mb-2 text-[var(--text-dim)]">
                      Your answer:{" "}
                      <strong style={{ color: ans.isCorrect ? "var(--olive)" : "var(--red)" }}>
                        {ans.selected >= 0 ? ans.question.options[ans.selected] : "Timed out"}
                      </strong>
                      {!ans.isCorrect && (
                        <>
                          {" "}· Correct:{" "}
                          <strong style={{ color: "var(--olive)" }}>
                            {ans.question.options[ans.question.answer]}
                          </strong>
                        </>
                      )}
                    </div>

                    <div
                      className="text-xs p-3 rounded-xl border mt-2 leading-relaxed surface"
                      style={{ borderColor: "var(--border-dim)", color: "var(--text-dim)" }}
                    >
                      <strong className="block text-[11px] uppercase tracking-wider mb-1" style={{ color: "var(--olive)" }}>
                        Shortcut:
                      </strong>
                      <MathView>{ans.question.explanation}</MathView>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </motion.div>
      )}
    </div>
  );
}
