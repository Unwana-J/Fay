"use client";

import React, { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import {
  Trophy,
  Swords,
  Zap,
  Clock,
  ArrowRight,
  ChevronRight,
  Sparkles,
  Plus,
  Users,
  CheckCircle2,
  Flame,
  Crown,
  Gamepad2,
  Presentation,
  X,
} from "lucide-react";
import { useAppStore } from "@/store/useAppStore";
import {
  getAllLocalLeagues,
  computeUserLeagueSummary,
  saveLocalLeague,
  getDeletedLocalLeagues,
  type FriendshipLeague,
} from "@/lib/trivia-league";
import {
  getAllLocalChallenges,
  getPublicChallenges,
  getDetailedChallengeCountdown,
  getUserChallengeAttempt,
  getDismissedChallengeIds,
  dismissChallengeFromArena,
  dismissChallengesFromArena,
  type TriviaChallenge,
} from "@/lib/trivia-challenge";
import { cn } from "@/lib/utils";
import {
  getAllLocalMathleticsLeagues,
  computeUserMathleticsLeagueSummary,
  saveLocalMathleticsLeague,
  getDeletedLocalMathleticsLeagues,
  getLocalMathleticsLeagueScores,
  normalizeMathleticsScore,
  type MathleticsLeague,
  type MathleticsLeagueScore,
} from "@/lib/mathletics-league";
import {
  getRecentArticulateRooms,
  removeRecentArticulateRoom,
} from "@/lib/articulate-recent";
import type { ArticulateRoom } from "@/lib/articulate-room";

const ARTICULATE_STALE_MS = 24 * 60 * 60 * 1000;
const MAX_VISIBLE_ARENAS = 6;

function getLeagueRecencyMs(league: { createdAt?: string; startDate?: string }): number {
  if (league.createdAt) {
    const ts = Date.parse(league.createdAt);
    if (!Number.isNaN(ts)) return ts;
  }
  if (league.startDate) {
    const ts = Date.parse(league.startDate);
    if (!Number.isNaN(ts)) return ts;
  }
  return 0;
}

function GamePill({ label }: { label: string }) {
  return (
    <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-[var(--text-mute)]">
      {label}
    </span>
  );
}
import NewGameActionModal from "@/components/games/NewGameActionModal";
import CreateLeagueModal from "@/components/trivia/CreateLeagueModal";

interface ActiveArenasShowcaseProps {
  onTabChange?: (tab: "solo" | "league" | "challenge" | "leaderboard" | "history") => void;
  onStartChallenge?: (challenge: TriviaChallenge) => void;
  onCreateLeague?: () => void;
  onCreateChallenge?: () => void;
  showParlorLinks?: boolean;
  hideWhenEmpty?: boolean;
  className?: string;
}

export default function ActiveArenasShowcase({
  onTabChange,
  onStartChallenge,
  onCreateLeague,
  onCreateChallenge,
  showParlorLinks = true,
  hideWhenEmpty = false,
  className,
}: ActiveArenasShowcaseProps) {
  const router = useRouter();
  const profile = useAppStore((s) => s.profile);

  const [leagues, setLeagues] = useState<FriendshipLeague[]>([]);
  const [challenges, setChallenges] = useState<TriviaChallenge[]>([]);
  const [dismissedIds, setDismissedIds] = useState<string[]>([]);
  const [showActionModal, setShowActionModal] = useState(false);
  const [showCreateLeagueModal, setShowCreateLeagueModal] = useState(false);
  const [mathLeagues, setMathLeagues] = useState<MathleticsLeague[]>([]);
  const [mathCloudScores, setMathCloudScores] = useState<MathleticsLeagueScore[]>([]);
  const [articulateRooms, setArticulateRooms] = useState<ArticulateRoom[]>([]);
  const [showAllArenas, setShowAllArenas] = useState(false);

  // 1b. Quant (Mathletics) leagues: local + cloud sync
  useEffect(() => {
    // Read localStorage after mount (deferred) to avoid SSR hydration mismatch and cascading renders
    Promise.resolve().then(() => setMathLeagues(getAllLocalMathleticsLeagues()));
    if (!profile.id && !profile.username) return;
    const q = new URLSearchParams();
    if (profile.id) q.set("userId", profile.id);
    if (profile.username) q.set("username", profile.username);
    fetch(`/api/mathletics/league?${q.toString()}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.leagues && Array.isArray(data.leagues)) {
          const deleted = getDeletedLocalMathleticsLeagues();
          data.leagues.forEach((l: MathleticsLeague) => {
            if (!deleted.includes(l.code.toUpperCase())) saveLocalMathleticsLeague(l);
          });
          setMathLeagues(getAllLocalMathleticsLeagues());
        }
        if (Array.isArray(data?.userScores)) setMathCloudScores(data.userScores);
      })
      .catch(() => {});
  }, [profile.id, profile.username]);

  // 1c. Online Articulate rooms this device joined: fetch live state, drop finished/stale ones
  useEffect(() => {
    const recent = getRecentArticulateRooms().slice(0, 6);
    if (recent.length === 0) return;
    let cancelled = false;
    Promise.all(
      recent.map(async (r) => {
        try {
          const res = await fetch(`/api/articulate/room?code=${encodeURIComponent(r.code)}`, { cache: "no-store" });
          if (res.status === 404) {
            removeRecentArticulateRoom(r.code);
            return null;
          }
          if (!res.ok) return null;
          const data = await res.json();
          const room: ArticulateRoom | undefined = data?.room;
          if (!room) return null;
          const lastTs = Date.parse(room.last_activity_at || room.updated_at || room.created_at || "") || r.joinedAt;
          const myId = profile.id || (typeof window !== "undefined" ? localStorage.getItem("fey_device_player_id") : null);
          const kicked = Boolean(myId && room.kicked_players?.includes(myId));
          if (room.status === "game_over" || kicked || Date.now() - lastTs > ARTICULATE_STALE_MS) {
            removeRecentArticulateRoom(r.code);
            return null;
          }
          return room;
        } catch {
          return null;
        }
      })
    ).then((rooms) => {
      if (!cancelled) setArticulateRooms(rooms.filter(Boolean) as ArticulateRoom[]);
    });
    return () => {
      cancelled = true;
    };
  }, [profile.id]);

  // 1. Refresh leagues & sync from cloud
  useEffect(() => {
    const list = getAllLocalLeagues();
    setLeagues(list);

    if (profile.id || profile.username) {
      const q = new URLSearchParams();
      if (profile.id) q.set("userId", profile.id);
      if (profile.username) q.set("username", profile.username);

      fetch(`/api/trivia/league?${q.toString()}`)
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (data?.leagues && Array.isArray(data.leagues)) {
            const deleted = getDeletedLocalLeagues();
            data.leagues.forEach((l: FriendshipLeague) => {
              if (!deleted.includes(l.code.toUpperCase())) {
                saveLocalLeague(l);
              }
            });
            setLeagues(getAllLocalLeagues());
          }
        })
        .catch(() => {});
    }
  }, [profile.id, profile.username]);

  // 2. Load challenges (local + public) & dismissed challenge IDs
  useEffect(() => {
    setDismissedIds(getDismissedChallengeIds());
    const local = getAllLocalChallenges();
    const pub = getPublicChallenges();
    const map = new Map<string, TriviaChallenge>();
    pub.forEach((c) => map.set(c.id, c));
    local.forEach((c) => map.set(c.id, c));
    setChallenges(Array.from(map.values()));
  }, []);

  // Compute active leagues with user summaries
  const activeLeagues = useMemo(() => {
    return leagues
      .map((league) => {
        const summary = computeUserLeagueSummary(
          league,
          profile.id,
          profile.username || "Scholar"
        );
        return { league, summary };
      })
      .filter(({ summary }) => summary.status.isActive || summary.status.isUpcoming);
  }, [leagues, profile.id, profile.username]);

  // Leagues where today's quiz drop has NOT been completed
  const pendingDailyDrops = useMemo(() => {
    return activeLeagues.filter(
      ({ summary }) => summary.status.isActive && !summary.hasCompletedToday
    );
  }, [activeLeagues]);

  // Active challenges that have not expired and have not been dismissed by the user
  const activeChallenges = useMemo(() => {
    const dismissedSet = new Set(dismissedIds);
    return challenges
      .filter((c) => !dismissedSet.has(c.id))
      .map((c) => {
        const countdown = getDetailedChallengeCountdown(c);
        const attempt = getUserChallengeAttempt(c.id, profile.username || "");
        return { challenge: c, countdown, attempt };
      })
      .filter(({ countdown }) => !countdown.isExpired)
      .sort((a, b) => (b.challenge.createdAt || 0) - (a.challenge.createdAt || 0));
  }, [challenges, dismissedIds, profile.username]);

  const completedActiveChallengeIds = useMemo(() => {
    return activeChallenges.filter(({ attempt }) => Boolean(attempt)).map(({ challenge }) => challenge.id);
  }, [activeChallenges]);

  const activeMathLeagues = useMemo(() => {
    return mathLeagues
      .map((league) => {
        const code = league.code.toUpperCase();
        const local = getLocalMathleticsLeagueScores(code);
        const cloud = mathCloudScores
          .filter((s) => (s.leagueCode || "").toUpperCase() === code)
          .map(normalizeMathleticsScore);
        const merged = new Map<string, MathleticsLeagueScore>();
        for (const s of [...local, ...cloud]) {
          const key = `${(s.username || s.userId || "").trim().toLowerCase()}_${s.dayNumber}`;
          const prev = merged.get(key);
          if (!prev || (s.points || 0) >= (prev.points || 0)) merged.set(key, s);
        }
        const summary = computeUserMathleticsLeagueSummary(
          league,
          profile.id,
          profile.username || "Scholar",
          Array.from(merged.values())
        );
        return { league, summary };
      })
      .filter(({ summary }) => summary.status.isActive || summary.status.isUpcoming);
  }, [mathLeagues, mathCloudScores, profile.id, profile.username]);

  const pendingMathDrops = useMemo(
    () => activeMathLeagues.filter(({ summary }) => summary.status.isActive && !summary.hasCompletedToday),
    [activeMathLeagues]
  );

  const totalActiveCompetitions =
    activeLeagues.length + activeChallenges.length + activeMathLeagues.length + articulateRooms.length;
  const hasPendingAction =
    pendingDailyDrops.length > 0 ||
    pendingMathDrops.length > 0 ||
    articulateRooms.some((r) => r.status === "playing" || r.status === "round_end");

  function handleDismissArticulate(code: string, e: React.MouseEvent) {
    e.stopPropagation();
    removeRecentArticulateRoom(code);
    setArticulateRooms((prev) => prev.filter((r) => r.room_code !== code));
  }

  function handleDismissChallenge(challengeId: string, e: React.MouseEvent) {
    e.stopPropagation();
    const updated = dismissChallengeFromArena(challengeId);
    setDismissedIds(updated);
  }

  function handleDismissAllCompleted(e: React.MouseEvent) {
    e.stopPropagation();
    if (completedActiveChallengeIds.length === 0) return;
    const updated = dismissChallengesFromArena(completedActiveChallengeIds);
    setDismissedIds(updated);
  }

  function handleLeagueClick(code: string) {
    router.push(`/games/trivia/league/${code}`);
  }

  function handleChallengePlay(c: TriviaChallenge) {
    if (onStartChallenge) {
      onStartChallenge(c);
    } else {
      router.push(`/games/trivia?challenge=${encodeURIComponent(c.id)}`);
    }
  }

  if (hideWhenEmpty && totalActiveCompetitions === 0 && !showParlorLinks) {
    return null;
  }

  return (
    <div className={cn("space-y-4 mb-6", className)}>
      {/* ── Active Arenas Section ── */}
      {totalActiveCompetitions > 0 ? (
        <div
          className="rounded-3xl p-5 sm:p-6 border relative overflow-hidden shadow-xs"
          style={{
            borderColor: hasPendingAction ? "rgba(122, 28, 46, 0.3)" : "var(--border-dim)",
            background:
              hasPendingAction
                ? "rgba(122, 28, 46, 0.03)"
                : "var(--bg-card)",
          }}
        >
          {/* Header */}
          <div className="flex items-center justify-between gap-2.5 mb-4 flex-wrap">
            <div className="flex items-center gap-2 min-w-0">
              <span className="w-2 h-2 rounded-full bg-[var(--terra)] shrink-0" />
              <span className="font-space font-extrabold text-sm sm:text-base text-[var(--text)] tracking-tight truncate">
                Live Games
              </span>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-[var(--terra)]/15 text-[var(--terra)] font-bold border border-[var(--terra)]/30 whitespace-nowrap shrink-0">
                {totalActiveCompetitions} Active
              </span>
            </div>

            <div className="flex items-center gap-2 shrink-0 flex-wrap">
              {completedActiveChallengeIds.length > 0 && (
                <button
                  type="button"
                  onClick={handleDismissAllCompleted}
                  className="px-2.5 py-1 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-input)] hover:bg-[var(--bg-base)] text-[var(--text-dim)] hover:text-[var(--text)] font-space font-bold text-[11px] flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
                  title="Close completed challenges to declutter Live Games"
                >
                  <X size={12} />
                  <span>Close Completed ({completedActiveChallengeIds.length})</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => setShowActionModal(true)}
                className="btn-terra !px-3 !py-1.5 !rounded-xl font-space font-bold !text-xs flex items-center gap-1 whitespace-nowrap"
                title="Create League, Challenge, or Solo"
              >
                <Plus size={13} strokeWidth={2.5} />
                <span>Create</span>
              </button>

              {onTabChange && (
                <div className="flex items-center gap-2">
                  {activeLeagues.length > 0 && (
                    <button
                      type="button"
                      onClick={() => onTabChange("league")}
                      className="text-xs font-mono font-bold text-[var(--terra)] hover:underline flex items-center gap-1 cursor-pointer whitespace-nowrap"
                    >
                      <span>Leagues ({activeLeagues.length})</span>
                      <ChevronRight size={13} />
                    </button>
                  )}
                  {activeChallenges.length > 0 && (
                    <button
                      type="button"
                      onClick={() => onTabChange("challenge")}
                      className="text-xs font-mono font-bold text-[var(--olive)] hover:underline flex items-center gap-1 cursor-pointer whitespace-nowrap"
                    >
                      <span>Challenges ({activeChallenges.length})</span>
                      <ChevronRight size={13} />
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Cards Grid — priority order: pending drops, live Articulate rooms, done-today leagues, challenges */}
          {(() => {
            const cards: React.ReactNode[] = [];

            // 1. Pending drops (Trivia + Quant combined, most recent first)
            const pendingDrops: Array<
              | { kind: "trivia"; league: FriendshipLeague; summary: ReturnType<typeof computeUserLeagueSummary>; sortMs: number }
              | { kind: "quant"; league: MathleticsLeague; summary: ReturnType<typeof computeUserMathleticsLeagueSummary>; sortMs: number }
            > = [
              ...pendingDailyDrops.map(({ league, summary }) => ({
                kind: "trivia" as const,
                league,
                summary,
                sortMs: getLeagueRecencyMs(league),
              })),
              ...pendingMathDrops.map(({ league, summary }) => ({
                kind: "quant" as const,
                league,
                summary,
                sortMs: getLeagueRecencyMs(league),
              })),
            ].sort((a, b) => b.sortMs - a.sortMs);

            pendingDrops.forEach((item) => {
              if (item.kind === "trivia") {
                const { league, summary } = item;
                const targetDrop = summary.nextDropNumber ?? summary.activeDropNumber;
                cards.push(
                  <div
                    key={`trivia-${league.code}`}
                    onClick={() => handleLeagueClick(league.code)}
                    className="p-3.5 sm:p-4 rounded-2xl border surface flex items-center justify-between gap-3 cursor-pointer hover:shadow-sm transition-[border-color,box-shadow,transform] duration-150 active:scale-[0.99] relative group"
                    style={{ borderColor: "rgba(122, 28, 46, 0.3)" }}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 mb-1 flex-wrap">
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-mono font-bold bg-[var(--terra)] text-white uppercase tracking-wider whitespace-nowrap">
                          <Zap size={10} /> Drop {targetDrop}/{summary.totalDrops}
                        </span>
                        <GamePill label="Trivia" />
                        <span className="text-[10px] font-mono text-[var(--text-mute)]">{league.code}</span>
                      </div>
                      <h4 className="font-space font-bold text-sm sm:text-base text-[var(--text)] group-hover:text-[var(--terra)] transition-colors truncate">
                        {league.title}
                      </h4>
                      <p className="text-[11px] text-[var(--text-dim)] truncate">
                        @{league.creatorName} • Day {Math.max(1, summary.elapsedDays)} • {league.questionsPerDay} Qs
                      </p>
                    </div>
                    <div className="btn-terra px-3 py-1.5 rounded-xl font-space font-bold text-xs shadow-xs shrink-0 whitespace-nowrap">
                      <span>Play Drop {targetDrop}</span>
                    </div>
                  </div>
                );
              } else {
                const { league, summary } = item;
                const isSprint = league.format === "sprint_duel" || summary.totalDrops === 1;
                const targetDrop = summary.nextDropNumber ?? summary.activeDropNumber;
                cards.push(
                  <div
                    key={`quant-${league.code}`}
                    onClick={() => router.push(`/games/mathletics/league/${league.code}`)}
                    className="p-3.5 sm:p-4 rounded-2xl border surface flex items-center justify-between gap-3 cursor-pointer hover:shadow-sm transition-[border-color,box-shadow,transform] duration-150 active:scale-[0.99] relative group"
                    style={{ borderColor: "rgba(122, 28, 46, 0.3)" }}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 mb-1 flex-wrap">
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-mono font-bold bg-[var(--terra)] text-white uppercase tracking-wider whitespace-nowrap">
                          <Zap size={10} /> {isSprint ? "Sprint Duel" : `Drop ${targetDrop}/${summary.totalDrops}`}
                        </span>
                        <GamePill label="Quant" />
                        <span className="text-[10px] font-mono text-[var(--text-mute)]">{league.code}</span>
                      </div>
                      <h4 className="font-space font-bold text-sm sm:text-base text-[var(--text)] group-hover:text-[var(--terra)] transition-colors truncate">
                        {league.title}
                      </h4>
                      <p className="text-[11px] text-[var(--text-dim)] truncate">
                        @{league.creatorName} • Day {Math.max(1, summary.elapsedDays)} • {league.questionsPerDay || 10} Qs
                      </p>
                    </div>
                    <div className="btn-terra px-3 py-1.5 rounded-xl font-space font-bold text-xs shadow-xs shrink-0 whitespace-nowrap">
                      <span>{isSprint ? "Play Sprint" : `Play Drop ${targetDrop}`}</span>
                    </div>
                  </div>
                );
              }
            });

            // 2. Online Articulate rooms (live matches before lobbies, most recent first)
            [...articulateRooms]
              .sort((a, b) => {
                const liveDiff = Number(b.status !== "lobby") - Number(a.status !== "lobby");
                if (liveDiff !== 0) return liveDiff;
                const aTs = Date.parse(a.last_activity_at || a.updated_at || a.created_at || "") || 0;
                const bTs = Date.parse(b.last_activity_at || b.updated_at || b.created_at || "") || 0;
                return bTs - aTs;
              })
              .forEach((room) => {
                const isLive = room.status === "playing" || room.status === "round_end";
                const teams = [room.teams?.teamA, room.teams?.teamB, room.teams?.teamC, room.teams?.teamD].filter(
                  Boolean
                ) as Array<{ name: string; score: number; playerIds: string[] }>;
                const playerCount = teams.reduce((n, t) => n + (t.playerIds?.length || 0), 0);
                const scoreLine = teams.map((t) => `${t.name} ${t.score ?? 0}`).join(" · ");
                cards.push(
                  <div
                    key={`articulate-${room.room_code}`}
                    onClick={() => router.push(`/play/room/${room.room_code}`)}
                    className="p-4 rounded-2xl border surface flex flex-col justify-between gap-3 cursor-pointer hover:shadow-sm transition-[border-color,box-shadow,transform] duration-150 active:scale-[0.99] relative group"
                    style={{ borderColor: isLive ? "rgba(122, 28, 46, 0.3)" : "var(--border-dim)" }}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-1.5">
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className={cn(
                              "inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-mono font-bold uppercase tracking-wider whitespace-nowrap",
                              isLive
                                ? "bg-[var(--terra)] text-white"
                                : "bg-[var(--olive)]/15 text-[var(--olive)] border border-[var(--olive)]/30"
                            )}
                          >
                            <Users size={10} /> {isLive ? "Live Now" : "In Lobby"}
                          </span>
                          <GamePill label="Articulate" />
                        </div>
                        <button
                          type="button"
                          onClick={(e) => handleDismissArticulate(room.room_code, e)}
                          className="w-6 h-6 -mr-1 rounded-lg flex items-center justify-center text-[var(--text-mute)] hover:text-[var(--text)] hover:bg-[var(--bg-input)] border border-transparent hover:border-[var(--border-dim)] transition-colors cursor-pointer"
                          title="Remove from Live Games"
                          aria-label={`Remove room ${room.room_code} from Live Games`}
                        >
                          <X size={13} />
                        </button>
                      </div>
                      <h4 className="font-space font-bold text-base text-[var(--text)] group-hover:text-[var(--terra)] transition-colors line-clamp-1">
                        {room.room_name || `Room ${room.room_code}`}
                      </h4>
                      <p className="text-[11px] text-[var(--text-dim)] mt-0.5 truncate">
                        @{room.host_name} • {playerCount} {playerCount === 1 ? "player" : "players"}
                      </p>
                    </div>
                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-[var(--border-dim)]">
                      <span className="text-[10px] font-mono font-bold text-[var(--text-dim)] truncate">
                        {isLive ? scoreLine : `Code: ${room.room_code}`}
                      </span>
                      <div
                        className={cn(
                          "px-3 py-1.5 rounded-xl font-space font-bold text-xs shrink-0 whitespace-nowrap",
                          isLive ? "btn-terra" : "btn-secondary"
                        )}
                      >
                        <span>Rejoin</span>
                      </div>
                    </div>
                  </div>
                );
              });

            // 3. Leagues already caught up (Trivia + Quant combined, most recent first)
            const doneToday: Array<{
              key: string;
              game: string;
              href: string;
              code: string;
              title: string;
              creatorName: string;
              elapsedDays: number;
              totalDrops: number;
              dropsCompleted: number;
              attemptPolicy?: string;
              rank: number;
              totalPoints: number;
              sortMs: number;
            }> = [
              ...activeLeagues
                .filter(({ summary }) => summary.status.isActive && summary.hasCompletedToday)
                .map(({ league, summary }) => ({
                  key: `trivia-done-${league.code}`,
                  game: "Trivia",
                  href: `/games/trivia/league/${league.code}`,
                  code: league.code,
                  title: league.title,
                  creatorName: league.creatorName,
                  elapsedDays: summary.elapsedDays,
                  totalDrops: summary.totalDrops,
                  dropsCompleted: summary.userDropsCompleted,
                  attemptPolicy: league.attemptPolicy,
                  rank: summary.userRank,
                  totalPoints: summary.userTotalPoints,
                  sortMs: getLeagueRecencyMs(league),
                })),
              ...activeMathLeagues
                .filter(({ summary }) => summary.status.isActive && summary.hasCompletedToday)
                .map(({ league, summary }) => ({
                  key: `quant-done-${league.code}`,
                  game: "Quant",
                  href: `/games/mathletics/league/${league.code}`,
                  code: league.code,
                  title: league.title,
                  creatorName: league.creatorName,
                  elapsedDays: summary.elapsedDays,
                  totalDrops: summary.totalDrops,
                  dropsCompleted: summary.userDropsCompleted,
                  attemptPolicy: league.attemptPolicy,
                  rank: summary.userRank,
                  totalPoints: summary.userTotalPoints,
                  sortMs: getLeagueRecencyMs(league),
                })),
            ].sort((a, b) => b.sortMs - a.sortMs);

            doneToday.forEach((item) => {
              const allDropsDone = item.dropsCompleted >= item.totalDrops;
              const footerHint = allDropsDone
                ? "All drops completed"
                : item.attemptPolicy === "host_controlled"
                ? `Awaiting host for Drop ${item.dropsCompleted + 1}`
                : "Next drop unlocks at midnight";
              cards.push(
                <div
                  key={item.key}
                  onClick={() => router.push(item.href)}
                  className="p-4 rounded-2xl border surface flex flex-col justify-between gap-3 cursor-pointer hover:shadow-sm transition-[border-color,box-shadow,transform] duration-150 active:scale-[0.99] relative group"
                  style={{ borderColor: "var(--border-dim)" }}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-mono font-bold bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 border border-emerald-500/30 whitespace-nowrap">
                          <CheckCircle2 size={11} /> {item.dropsCompleted}/{item.totalDrops} Drops Done
                        </span>
                        <GamePill label={item.game} />
                      </div>
                      <span className="text-[10px] font-mono font-bold text-[var(--text-dim)]">Code: {item.code}</span>
                    </div>
                    <h4 className="font-space font-bold text-base text-[var(--text)] group-hover:text-[var(--terra)] transition-colors line-clamp-1">
                      {item.title}
                    </h4>
                    <p className="text-[11px] text-[var(--text-dim)] mt-0.5">
                      {item.dropsCompleted > 0 ? (
                        <span className="font-semibold text-[var(--text)] inline-flex items-center gap-1">
                          <Crown size={11} className="text-[var(--gold)]" />
                          Day {Math.max(1, item.elapsedDays)} • Rank #{item.rank} • {item.totalPoints} pts
                        </span>
                      ) : (
                        `Day ${Math.max(1, item.elapsedDays)} • Hosted by @${item.creatorName}`
                      )}
                    </p>
                  </div>
                  <div className="flex items-center justify-between pt-2 border-t border-[var(--border-dim)]">
                    <span className="text-[10px] font-mono text-[var(--text-dim)]">{footerHint}</span>
                    <div className="btn-secondary px-3 py-1.5 rounded-xl font-space font-bold text-xs">
                      <span>View</span>
                    </div>
                  </div>
                </div>
              );
            });

            // 4. Active 1v1 / Group Challenges
            activeChallenges.forEach(({ challenge, countdown, attempt }) => {
              cards.push(
                <div
                  key={`challenge-${challenge.id}`}
                  onClick={() => handleChallengePlay(challenge)}
                  className="p-4 rounded-2xl border surface flex flex-col justify-between gap-3 cursor-pointer hover:shadow-sm transition-[border-color,box-shadow,transform] duration-150 active:scale-[0.99] relative group"
                  style={{ borderColor: "var(--border-dim)" }}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-mono font-bold bg-[var(--olive)]/15 text-[var(--olive)] border border-[var(--olive)]/30 whitespace-nowrap">
                          <Swords size={11} /> 1v1 Challenge
                        </span>
                        <GamePill label="Trivia" />
                      </div>
                      <div className="flex items-center gap-1.5">
                        <span className="text-[10px] font-mono text-[var(--text-dim)] flex items-center gap-1">
                          <Clock size={10} />
                          {countdown.isIndefinite ? "Open" : countdown.remainingText}
                        </span>
                        <button
                          type="button"
                          onClick={(e) => handleDismissChallenge(challenge.id, e)}
                          className="w-6 h-6 -mr-1 rounded-lg flex items-center justify-center text-[var(--text-mute)] hover:text-[var(--text)] hover:bg-[var(--bg-input)] border border-transparent hover:border-[var(--border-dim)] transition-colors cursor-pointer"
                          title="Close challenge and remove from Live Games"
                          aria-label={`Close ${challenge.title}`}
                        >
                          <X size={13} />
                        </button>
                      </div>
                    </div>
                    <h4 className="font-space font-bold text-base text-[var(--text)] group-hover:text-[var(--olive)] transition-colors line-clamp-1">
                      {challenge.title}
                    </h4>
                    <p className="text-[11px] text-[var(--text-dim)] mt-0.5">
                      {challenge.questionCount} Questions • by @{challenge.creatorName}
                    </p>
                  </div>
                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-[var(--border-dim)]">
                    <span className="text-[10px] font-mono font-bold text-[var(--text-dim)] truncate">
                      {attempt ? (
                        <span className="text-emerald-600 dark:text-emerald-400">
                          Score: {attempt.pct}% ({attempt.score}/{attempt.total})
                        </span>
                      ) : (
                        "Ready to play"
                      )}
                    </span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {attempt && (
                        <button
                          type="button"
                          onClick={(e) => handleDismissChallenge(challenge.id, e)}
                          className="px-2.5 py-1.5 rounded-xl border border-[var(--border-dim)] hover:bg-[var(--bg-input)] text-[var(--text-dim)] hover:text-[var(--text)] font-space font-bold text-xs transition-colors cursor-pointer"
                          title="Close completed challenge"
                        >
                          Close
                        </button>
                      )}
                      <div className="btn-primary px-3.5 py-1.5 rounded-xl font-space font-bold text-xs">
                        <span>{attempt ? "Replay" : "Play Challenge"}</span>
                      </div>
                    </div>
                  </div>
                </div>
              );
            });

            const visible = showAllArenas ? cards : cards.slice(0, MAX_VISIBLE_ARENAS);
            const hiddenCount = cards.length - visible.length;

            return (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">{visible}</div>
                {(hiddenCount > 0 || (showAllArenas && cards.length > MAX_VISIBLE_ARENAS)) && (
                  <button
                    type="button"
                    onClick={() => setShowAllArenas((v) => !v)}
                    className="mt-3 w-full py-2 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-input)] hover:bg-[var(--bg-base)] text-[var(--text-dim)] hover:text-[var(--text)] font-space font-bold text-xs transition-colors cursor-pointer"
                  >
                    {showAllArenas ? "Show fewer" : `Show all ${cards.length} games`}
                  </button>
                )}
              </>
            );
          })()}
        </div>
      ) : (
        /* Empty State: Quick-Action Starter Cards */
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div
            onClick={() => onTabChange ? onTabChange("league") : router.push("/games/trivia?tab=league")}
            className="p-4 sm:p-5 rounded-2xl border surface transition-[border-color,box-shadow,transform] duration-150 hover:border-[var(--terra)]/40 hover:shadow-sm active:scale-[0.99] cursor-pointer group flex flex-col justify-between"
            style={{ borderColor: "var(--border-dim)" }}
          >
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <div className="w-8 h-8 rounded-xl bg-[var(--terra)]/15 text-[var(--terra)] border border-[var(--terra)]/30 flex items-center justify-center">
                  <Trophy size={16} />
                </div>
                <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-[var(--terra)]">
                  Tournament
                </span>
              </div>
              <h4 className="font-space font-bold text-base text-[var(--text)] group-hover:text-[var(--terra)] transition-colors">
                Friendship Leagues
              </h4>
              <p className="text-xs text-[var(--text-dim)] leading-relaxed">
                Create or join a multi-day quiz cup with 1 daily drop and live cumulative rankings.
              </p>
            </div>
            <div className="pt-3 mt-3 border-t border-[var(--border-dim)] flex items-center justify-between text-xs font-mono font-bold text-[var(--terra)]">
              <span>Start League</span>
              <ArrowRight size={13} className="group-hover:translate-x-1 transition-transform" />
            </div>
          </div>

          <div
            onClick={() => onTabChange ? onTabChange("challenge") : router.push("/games/trivia?tab=challenge")}
            className="p-4 sm:p-5 rounded-2xl border surface transition-[border-color,box-shadow,transform] duration-150 hover:border-[var(--olive)]/40 hover:shadow-sm active:scale-[0.99] cursor-pointer group flex flex-col justify-between"
            style={{ borderColor: "var(--border-dim)" }}
          >
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <div className="w-8 h-8 rounded-xl bg-[var(--olive)]/15 text-[var(--olive)] border border-[var(--olive)]/30 flex items-center justify-center">
                  <Swords size={16} />
                </div>
                <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-[var(--olive)]">
                  1v1 Challenges
                </span>
              </div>
              <h4 className="font-space font-bold text-base text-[var(--text)] group-hover:text-[var(--olive)] transition-colors">
                Scholar Challenges
              </h4>
              <p className="text-xs text-[var(--text-dim)] leading-relaxed">
                Send a 10-question challenge link to friends on WhatsApp with an instant share card.
              </p>
            </div>
            <div className="pt-3 mt-3 border-t border-[var(--border-dim)] flex items-center justify-between text-xs font-mono font-bold text-[var(--olive)]">
              <span>Create Challenge</span>
              <ArrowRight size={13} className="group-hover:translate-x-1 transition-transform" />
            </div>
          </div>
        </div>
      )}

      {/* ── Parlor Games Quick Access ── */}
      {showParlorLinks && (
        <div
          className="p-3.5 sm:p-4 rounded-2xl surface border flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs"
          style={{ borderColor: "var(--border-dim)" }}
        >
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-[var(--terra)]/15 text-[var(--terra)] border border-[var(--terra)]/30 flex items-center justify-center">
              <Gamepad2 size={16} />
            </div>
            <div>
              <div className="font-space font-bold text-xs text-[var(--text)]">
                Fey Games Parlor
              </div>
              <p className="text-[11px] text-[var(--text-dim)]">
                More intellectual games &amp; party presentations
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <Link
              href="/podium"
              className="px-3 py-1.5 rounded-xl border border-[var(--border-dim)] text-xs font-space font-bold text-[var(--text)] hover:border-[var(--gold)] hover:text-[var(--gold)] transition-all flex items-center gap-1.5 bg-[var(--bg-input)] shadow-xs"
            >
              <Presentation size={13} className="text-[var(--gold)]" />
              <span>The Podium</span>
              <ChevronRight size={12} />
            </Link>

            <Link
              href="/play"
              className="px-3 py-1.5 rounded-xl border border-[var(--border-dim)] text-xs font-space font-bold text-[var(--terra)] hover:border-[var(--terra)] hover:text-[var(--terra)] transition-all flex items-center gap-1.5 bg-[var(--bg-input)] shadow-xs"
            >
              <Users size={13} className="text-[var(--terra)]" />
              <span>Articulate Online</span>
              <ChevronRight size={12} />
            </Link>
          </div>
        </div>
      )}

      {/* ── New Game Choice Action Modal ── */}
      <NewGameActionModal
        isOpen={showActionModal}
        onClose={() => setShowActionModal(false)}
        mode={onTabChange ? "trivia" : "hub"}
        onCreateLeague={() => {
          if (onCreateLeague) {
            onCreateLeague();
          } else {
            setShowCreateLeagueModal(true);
          }
        }}
        onCreateChallenge={() => {
          if (onCreateChallenge) {
            onCreateChallenge();
          } else if (onTabChange) {
            onTabChange("challenge");
          } else {
            router.push("/games/trivia?tab=challenge");
          }
        }}
        onCreateSolo={() => {
          if (onTabChange) {
            onTabChange("solo");
          }
          const el = document.getElementById("solo-quiz-config");
          if (el) {
            el.scrollIntoView({ behavior: "smooth" });
          } else {
            router.push("/games/trivia?tab=solo");
          }
        }}
        onCreateQuantLeague={() => router.push("/games/mathletics?tab=leagues")}
        onOpenQuant={() => router.push("/games/mathletics")}
        onOpenArticulate={() => router.push("/play")}
        onOpenPodium={() => router.push("/podium")}
      />

      {/* ── Direct League Creation Modal Fallback ── */}
      <CreateLeagueModal
        isOpen={showCreateLeagueModal}
        onClose={() => {
          setShowCreateLeagueModal(false);
          setLeagues(getAllLocalLeagues());
        }}
      />
    </div>
  );
}
