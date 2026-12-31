"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAppStore, ArticulateHistoryItem } from "@/store/useAppStore";
import { useGameStore } from "@/store/useGameStore";
import { useFeatureStore } from "@/store/useFeatureStore";
import { DEFAULT_FEATURE_FLAGS } from "@/lib/feature-flags";
import { GAME_CATEGORIES, CATEGORY_COLORS, CATEGORY_ICONS } from "@/lib/game-words";
import { ArrowLeft, Plus, Trash2, ArrowRight, Settings, Users, Gamepad2, Mic, Bot, Globe, Smartphone, Lock, Loader2, Sparkles, Play, Pause, Trophy, X, ChevronRight, Clock, Target, Eye, CheckCircle2, Volume2, HelpCircle } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { BuzzerSoundType, BUZZER_OPTIONS, calculateMatchPlayTime } from "@/lib/articulate-room";
import { playBuzzerSound } from "@/lib/sound";
import BoardMap from "./BoardMap";
import ArticulateGuideModal from "@/components/games/ArticulateGuideModal";

export default function SetupScreen({ onStart }: { onStart: () => void }) {
  const router = useRouter();
  const {
    profile,
    updateProfile,
    articulateHistory = [],
    removeArticulateRoom,
    saveArticulateRoom,
    hasSeenArticulateGuide,
    dismissArticulateGuide,
  } = useAppStore();
  const { features, fetchFeatures } = useFeatureStore();
  const enablePassThePhone = features?.enablePassThePhone ?? DEFAULT_FEATURE_FLAGS.enablePassThePhone;

  const [playMode, setPlayMode] = useState<"online" | "local">("online");
  const [showGuideModal, setShowGuideModal] = useState(false);

  // Automatically display the How to Play guide for new users who have never played before
  useEffect(() => {
    if (!hasSeenArticulateGuide && (!articulateHistory || articulateHistory.length === 0)) {
      setShowGuideModal(true);
    }
  }, [hasSeenArticulateGuide, articulateHistory]);

  const handleCloseGuide = useCallback(() => {
    dismissArticulateGuide();
    setShowGuideModal(false);
  }, [dismissArticulateGuide]);

  useEffect(() => {
    fetchFeatures();
  }, [fetchFeatures]);

  useEffect(() => {
    if (!enablePassThePhone && playMode === "local") {
      setPlayMode("online");
    }
  }, [enablePassThePhone, playMode]);
  const [isCreatingOnline, setIsCreatingOnline] = useState(false);
  const [onlineJoinCode, setOnlineJoinCode] = useState("");
  const [onlineJoinError, setOnlineJoinError] = useState<string | null>(null);
  const [onlineTimerSeconds, setOnlineTimerSeconds] = useState<30 | 45 | 60>(45);
  const [onlineScoreGoal, setOnlineScoreGoal] = useState<number>(20);
  const [onlineBuzzerSound, setOnlineBuzzerSound] = useState<BuzzerSoundType>("classic");
  const [onlineRoomName, setOnlineRoomName] = useState("");
  const [onlineTeamCount, setOnlineTeamCount] = useState<number>(2);
  const [onlineTeamAName, setOnlineTeamAName] = useState("");
  const [onlineTeamBName, setOnlineTeamBName] = useState("");
  const [onlineTeamCName, setOnlineTeamCName] = useState("");
  const [onlineTeamDName, setOnlineTeamDName] = useState("");
  const [showAdvancedNaming, setShowAdvancedNaming] = useState(false);
  const [selectedCompletedMatch, setSelectedCompletedMatch] = useState<ArticulateHistoryItem | null>(null);
  const [isLoadingMatchDetails, setIsLoadingMatchDetails] = useState(false);

  const getPlausibleDuration = (durationSeconds?: number, match?: Partial<ArticulateHistoryItem>): number => {
    if (durationSeconds && durationSeconds > 0 && durationSeconds <= 7200) {
      return durationSeconds;
    }
    const totalScore = (match?.scoreA || 0) + (match?.scoreB || 0) + (match?.scoreC || 0) + (match?.scoreD || 0);
    const rounds = match?.roundNumber || Math.max(1, Math.ceil(totalScore / 3.5));
    return Math.max(45, rounds * 70);
  };

  const formatMatchDuration = (seconds?: number): string => {
    if (!seconds || seconds <= 0) return "15 mins";
    const hours = Math.floor(seconds / 3600);
    if (hours > 0) {
      const roundedMins = Math.round((seconds % 3600) / 60);
      const displayHours = hours + Math.floor(roundedMins / 60);
      const displayMins = roundedMins % 60;
      return displayMins > 0 ? `${displayHours}h ${displayMins}m` : `${displayHours}h`;
    }
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    if (mins === 0) return `${secs}s`;
    if (secs === 0) return `${mins} min${mins === 1 ? "" : "s"}`;
    return `${mins}m ${secs}s`;
  };

  // Helper to fetch server room state and backfill participants & duration
  const enrichMatchDetails = useCallback(
    async (match: ArticulateHistoryItem): Promise<ArticulateHistoryItem> => {
      try {
        const res = await fetch(`/api/articulate/room?code=${match.roomCode}`);
        const data = await res.json();
        if (data.room) {
          const roomData = data.room;
          const allIds = Array.from(
            new Set([
              ...(roomData.teams?.teamA?.playerIds || []),
              ...(roomData.teams?.teamB?.playerIds || []),
              ...(roomData.teams?.teamC?.playerIds || []),
              ...(roomData.teams?.teamD?.playerIds || []),
              ...(roomData.spectators || []),
              ...Object.keys(roomData.player_details || {}),
            ])
          );

          const realParticipants = allIds.map((id) => {
            const detail = roomData.player_details?.[id];
            const team = (roomData.teams?.teamA?.playerIds || []).includes(id)
              ? ("A" as const)
              : (roomData.teams?.teamB?.playerIds || []).includes(id)
              ? ("B" as const)
              : (roomData.teams?.teamC?.playerIds || []).includes(id)
              ? ("C" as const)
              : (roomData.teams?.teamD?.playerIds || []).includes(id)
              ? ("D" as const)
              : null;
            return {
              id,
              name:
                detail?.name && detail.name !== "Scholar" && detail.name !== "Learner" && !detail.name.startsWith("Scholar (")
                  ? detail.name
                  : id === roomData.host_id && roomData.host_name && roomData.host_name !== "Scholar" && roomData.host_name !== "Scholar Host"
                  ? roomData.host_name
                  : `Player (${id.replace(/^guest-/, "").slice(0, 5)})`,
              avatar: detail?.avatar || "/avatars/avatar-scholar.svg",
              team,
              isHost: id === roomData.host_id,
            };
          });

          const playTime = calculateMatchPlayTime(roomData);
          const realDuration = playTime.seconds;

          const enriched: ArticulateHistoryItem = {
            ...match,
            roomName: roomData.room_name || roomData.teams?.room_name || match.roomName,
            scoreA: roomData.teams?.teamA?.score ?? match.scoreA,
            scoreB: roomData.teams?.teamB?.score ?? match.scoreB,
            scoreC: roomData.teams?.teamC?.score ?? match.scoreC,
            scoreD: roomData.teams?.teamD?.score ?? match.scoreD,
            scoreGoal: roomData.settings?.scoreGoal || match.scoreGoal || 20,
            teamAColor: roomData.teams?.teamA?.color || match.teamAColor || "#EF4444",
            teamBColor: roomData.teams?.teamB?.color || match.teamBColor || "#3B82F6",
            teamCColor: roomData.teams?.teamC?.color || match.teamCColor || "#10B981",
            teamDColor: roomData.teams?.teamD?.color || match.teamDColor || "#F59E0B",
            teamAName: roomData.teams?.teamA?.name || match.teamAName || "Team Alpha",
            teamBName: roomData.teams?.teamB?.name || match.teamBName || "Team Omega",
            teamCName: roomData.teams?.teamC?.name || match.teamCName || "Team Delta",
            teamDName: roomData.teams?.teamD?.name || match.teamDName || "Team Sigma",
            teamCount: roomData.teams?.teamD ? 4 : roomData.teams?.teamC ? 3 : 2,
            gameMode: roomData.settings?.gameMode || match.gameMode || "classic",
            durationSeconds: realDuration,
            totalParticipants: realParticipants.length > 0 ? realParticipants.length : match.totalParticipants || 2,
            participants: realParticipants.length > 0 ? realParticipants : match.participants,
          };

          saveArticulateRoom(enriched);
          return enriched;
        }
      } catch (err) {
        console.warn("Could not enrich completed match:", err);
      }
      return match;
    },
    [saveArticulateRoom]
  );

  // When opening a completed match, enrich it immediately
  const handleOpenCompletedMatch = async (match: ArticulateHistoryItem) => {
    setSelectedCompletedMatch(match);
    setIsLoadingMatchDetails(true);
    try {
      const enriched = await enrichMatchDetails(match);
      setSelectedCompletedMatch(enriched);
    } finally {
      setIsLoadingMatchDetails(false);
    }
  };

  // Auto-enrich any legacy completed match missing participant lists or duration on mount
  useEffect(() => {
    const legacyRooms = (articulateHistory || []).filter(
      (r) => r.status === "game_over" && (!r.participants || r.participants.length === 0 || !r.durationSeconds || r.durationSeconds > 7200)
    );
    legacyRooms.forEach((r) => {
      enrichMatchDetails(r);
    });
  }, [articulateHistory, enrichMatchDetails]);

  const {
    timerSeconds, setTimerSeconds,
    selectedCategories, toggleCategory, setSelectedCategories,
    difficulty, setDifficulty,
    numberOfRounds, setNumberOfRounds,
    teamCount, setTeamCount,
    playersA, playersB, playersC, playersD, setPlayers,
    colorA, colorB, colorC, colorD, setColors,
    scoreGoal, setScoreGoal,
    gameMode, setGameMode,
    feyVoiceEnabled, setFeyVoiceEnabled,
    aiRefereeEnabled, setAiRefereeEnabled,
    teamNameA, teamNameB, teamNameC, teamNameD, setTeamNames,
    shufflePlayers,
    buzzerSound, setBuzzerSound,
    startGame,
    gameTitle, setGameTitle,
    isGamePaused, savedPhase,
    resumeGame, discardSavedGame,
    turnOrder, currentRoundIndex, currentTurnIndex,
    activeSpeaker, getScore, getActiveTeams, getTeamName, getTeamColor
  } = useGameStore();

  const hasResumableGame = Boolean(isGamePaused || savedPhase) && (turnOrder?.length || 0) > 0;

  // Auto-switch to local mode if an in-progress match was paused
  useEffect(() => {
    if (hasResumableGame && enablePassThePhone) {
      setPlayMode("local");
    }
  }, [hasResumableGame, enablePassThePhone]);

  const [inputA, setInputA] = useState("");
  const [inputB, setInputB] = useState("");
  const [inputC, setInputC] = useState("");
  const [inputD, setInputD] = useState("");

  const activeRooms = (articulateHistory || []).filter((r) => r.status !== "game_over");
  const completedRooms = (articulateHistory || []).filter((r) => r.status === "game_over");

  const AVAILABLE_COLORS = [
    { name: "Red", hex: "#EF4444" },
    { name: "Blue", hex: "#3B82F6" },
    { name: "Green", hex: "#10B981" },
    { name: "Gold", hex: "#F59E0B" },
    { name: "Purple", hex: "#8B5CF6" },
    { name: "Orange", hex: "#F97316" },
    { name: "Teal", hex: "#14B8A6" },
    { name: "Rose", hex: "#F43F5E" }
  ];

  const addPlayerA = () => {
    if (inputA.trim()) {
      const isDefault = playersA.length === 1 && (playersA[0] === "Player A1" || playersA[0] === "Player A");
      const base = isDefault ? [] : playersA;
      setPlayers([...base, inputA.trim()], playersB, playersC, playersD);
      setInputA("");
    }
  };

  const addPlayerB = () => {
    if (inputB.trim()) {
      const isDefault = playersB.length === 1 && (playersB[0] === "Player B1" || playersB[0] === "Player B");
      const base = isDefault ? [] : playersB;
      setPlayers(playersA, [...base, inputB.trim()], playersC, playersD);
      setInputB("");
    }
  };

  const addPlayerC = () => {
    if (inputC.trim()) {
      const isDefault = playersC.length === 1 && (playersC[0] === "Player C1" || playersC[0] === "Player C");
      const base = isDefault ? [] : playersC;
      setPlayers(playersA, playersB, [...base, inputC.trim()], playersD);
      setInputC("");
    }
  };

  const addPlayerD = () => {
    if (inputD.trim()) {
      const isDefault = playersD.length === 1 && (playersD[0] === "Player D1" || playersD[0] === "Player D");
      const base = isDefault ? [] : playersD;
      setPlayers(playersA, playersB, playersC, [...base, inputD.trim()]);
      setInputD("");
    }
  };

  const updatePlayerA = (idx: number, newName: string) => {
    const updated = [...playersA];
    updated[idx] = newName;
    setPlayers(updated, playersB, playersC, playersD);
  };

  const updatePlayerB = (idx: number, newName: string) => {
    const updated = [...playersB];
    updated[idx] = newName;
    setPlayers(playersA, updated, playersC, playersD);
  };

  const updatePlayerC = (idx: number, newName: string) => {
    const updated = [...playersC];
    updated[idx] = newName;
    setPlayers(playersA, playersB, updated, playersD);
  };

  const updatePlayerD = (idx: number, newName: string) => {
    const updated = [...playersD];
    updated[idx] = newName;
    setPlayers(playersA, playersB, playersC, updated);
  };

  const removePlayerA = (idx: number) => {
    const updated = playersA.filter((_, i) => i !== idx);
    setPlayers(updated, playersB, playersC, playersD);
  };

  const removePlayerB = (idx: number) => {
    const updated = playersB.filter((_, i) => i !== idx);
    setPlayers(playersA, updated, playersC, playersD);
  };

  const removePlayerC = (idx: number) => {
    const updated = playersC.filter((_, i) => i !== idx);
    setPlayers(playersA, playersB, updated, playersD);
  };

  const removePlayerD = (idx: number) => {
    const updated = playersD.filter((_, i) => i !== idx);
    setPlayers(playersA, playersB, playersC, updated);
  };

  const handleCreateOnlineRoom = async () => {
    setIsCreatingOnline(true);
    setOnlineJoinError(null);
    try {
      const effectiveHostId =
        profile?.id ||
        (typeof crypto !== "undefined" && crypto.randomUUID
          ? crypto.randomUUID()
          : `player-${Math.random().toString(36).slice(2, 9)}`);
      const effectiveHostName =
        (profile?.username && profile.username !== "Scholar" && profile.username !== "Learner" ? profile.username.trim() : "") || "Host";

      if (!profile?.id) {
        updateProfile({ id: effectiveHostId, username: effectiveHostName });
      }

      const res = await fetch("/api/articulate/room", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          hostId: effectiveHostId,
          hostName: effectiveHostName,
          roomName: onlineRoomName.trim() || undefined,
          teamAName: onlineTeamAName.trim() || undefined,
          teamBName: onlineTeamBName.trim() || undefined,
          teamCName: onlineTeamCount >= 3 ? (onlineTeamCName.trim() || undefined) : undefined,
          teamDName: onlineTeamCount >= 4 ? (onlineTeamDName.trim() || undefined) : undefined,
          teamCount: onlineTeamCount,
          settings: {
            timerSeconds: onlineTimerSeconds,
            scoreGoal: onlineScoreGoal,
            categories: selectedCategories,
            difficulty,
            buzzerSound: onlineBuzzerSound,
            teamCount: onlineTeamCount,
          },
        }),
      });
      const data = await res.json();
      if (data.room?.room_code) {
        router.push(`/play/room/${data.room.room_code}`);
      } else {
        setOnlineJoinError(data.error || "Failed to create online room");
      }
    } catch (err) {
      console.error("Failed to create room:", err);
      setOnlineJoinError("Network error creating online room");
    } finally {
      setIsCreatingOnline(false);
    }
  };

  const handleJoinOnlineRoom = (e: React.FormEvent) => {
    e.preventDefault();
    let code = onlineJoinCode.trim().toUpperCase();
    if (!code) return;
    if (!code.startsWith("FEY-") && code.length === 4) {
      code = `FEY-${code}`;
    }
    router.push(`/play/room/${code}`);
  };

  const handleLaunch = () => {
    let finalA = [...playersA];
    let finalB = [...playersB];
    let finalC = [...playersC];
    let finalD = [...playersD];

    // If the user typed a name into inputA but didn't press Enter/Plus, auto-commit it
    if (inputA.trim()) {
      const isDefaultA = finalA.length === 1 && (finalA[0] === "Player A1" || finalA[0] === "Player A");
      finalA = isDefaultA ? [inputA.trim()] : [...finalA, inputA.trim()];
    }

    // If the user typed a name into inputB but didn't press Enter/Plus, auto-commit it
    if (inputB.trim()) {
      const isDefaultB = finalB.length === 1 && (finalB[0] === "Player B1" || finalB[0] === "Player B");
      finalB = isDefaultB ? [inputB.trim()] : [...finalB, inputB.trim()];
    }

    // If the user typed a name into inputC but didn't press Enter/Plus, auto-commit it
    if (teamCount >= 3 && inputC.trim()) {
      const isDefaultC = finalC.length === 1 && (finalC[0] === "Player C1" || finalC[0] === "Player C");
      finalC = isDefaultC ? [inputC.trim()] : [...finalC, inputC.trim()];
    }

    // If the user typed a name into inputD but didn't press Enter/Plus, auto-commit it
    if (teamCount >= 4 && inputD.trim()) {
      const isDefaultD = finalD.length === 1 && (finalD[0] === "Player D1" || finalD[0] === "Player D");
      finalD = isDefaultD ? [inputD.trim()] : [...finalD, inputD.trim()];
    }

    finalA = finalA.filter((p) => p.trim() !== "");
    finalB = finalB.filter((p) => p.trim() !== "");
    finalC = finalC.filter((p) => p.trim() !== "");
    finalD = finalD.filter((p) => p.trim() !== "");

    if (
      finalA.length === 0 ||
      finalB.length === 0 ||
      (teamCount >= 3 && finalC.length === 0) ||
      (teamCount >= 4 && finalD.length === 0)
    ) {
      alert(`All ${teamCount} active teams need at least one player to begin!`);
      return;
    }

    setPlayers(finalA, finalB, finalC, finalD);
    startGame();
    onStart();
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Back Link to Games */}
      <div>
        <Link
          href="/games"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--text-dim)] hover:text-[var(--text)] transition-colors group"
        >
          <ArrowLeft size={13} className="transition-transform group-hover:-translate-x-0.5" />
          <span>Back to Games</span>
        </Link>
      </div>

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="p-3 bg-[var(--terra)] text-white rounded-2xl shadow-sm">
            <Gamepad2 className="w-6 h-6 animate-pulse" />
          </div>
          <div>
            <h1 className="font-space font-extrabold text-3xl text-[var(--text)]">Fey Articulate</h1>
            <p className="text-sm text-[var(--text-dim)]">Fast-paced word description party game</p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <button
            type="button"
            onClick={() => setShowGuideModal(true)}
            className="py-2 px-3.5 rounded-2xl border border-[var(--border-dim)] bg-[var(--bg-card)] hover:bg-[var(--bg-panel)] text-[var(--text)] text-xs font-bold font-space flex items-center gap-1.5 transition-colors cursor-pointer shadow-xs"
            title="Game rules and voice call guide"
          >
            <HelpCircle className="w-4 h-4 text-[var(--terra)]" />
            <span>How to Play</span>
          </button>

          {/* Mode Selector: Only rendered if Pass-the-Phone feature flag is enabled */}
          {enablePassThePhone ? (
            <div className="flex p-1.5 rounded-2xl bg-[var(--bg-card)] border border-[var(--border-dim)] shadow-xs relative">
              <button
                type="button"
                onClick={() => setPlayMode("online")}
                className="relative py-2 px-4 rounded-xl text-xs font-bold font-space flex items-center gap-2 transition-colors cursor-pointer z-10"
              >
                {playMode === "online" && (
                  <motion.div
                    layoutId="articulateModePill"
                    transition={{ type: "spring", stiffness: 450, damping: 32 }}
                    className="absolute inset-0 rounded-xl bg-[var(--terra)] z-[-1] shadow-xs"
                  />
                )}
                <Globe className={`w-4 h-4 ${playMode === "online" ? "text-white" : "text-[var(--text-dim)]"}`} />
                <span className={playMode === "online" ? "text-white" : "text-[var(--text-dim)] hover:text-[var(--text)]"}>
                  Online Room (Friends)
                </span>
              </button>
              <button
                type="button"
                onClick={() => setPlayMode("local")}
                className="relative py-2 px-4 rounded-xl text-xs font-bold font-space flex items-center gap-2 transition-colors cursor-pointer z-10"
              >
                {playMode === "local" && (
                  <motion.div
                    layoutId="articulateModePill"
                    transition={{ type: "spring", stiffness: 450, damping: 32 }}
                    className="absolute inset-0 rounded-xl bg-[var(--olive)] z-[-1] shadow-xs"
                  />
                )}
                <Smartphone className={`w-4 h-4 ${playMode === "local" ? "text-white" : "text-[var(--text-dim)]"}`} />
                <span className={playMode === "local" ? "text-white" : "text-[var(--text-dim)] hover:text-[var(--text)]"}>
                  Pass-the-Phone (Local)
                </span>
              </button>
            </div>
          ) : (
            <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[var(--terra)]/10 text-[var(--terra)] border border-[var(--terra)]/20 text-xs font-bold font-space shadow-xs">
              <Globe className="w-4 h-4" />
              Online Match Hub
            </div>
          )}
        </div>
      </div>

      {/* Online Room Mode Screen (Clean & Instant) */}
      {playMode === "online" || !enablePassThePhone ? (
        <div className="space-y-8">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Host New Room Card */}
            <div className="surface rounded-3xl p-6 sm:p-8 border border-[var(--border-dim)] space-y-6 shadow-sm flex flex-col justify-between">
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div className="p-3 rounded-2xl bg-[var(--terra)]/10 text-[var(--terra)]">
                    <Globe className="w-6 h-6" />
                  </div>
                  <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-emerald-600 bg-emerald-500/10 px-2.5 py-1 rounded-full border border-emerald-500/20">
                    Online Rooms
                  </span>
                </div>

                <div className="space-y-1.5">
                  <h2 className="font-space font-extrabold text-2xl text-[var(--text)]">
                    Host an Online Match
                  </h2>
                  <p className="text-xs text-[var(--text-dim)] leading-relaxed">
                    Create a room and share the link with friends to play together in real time.
                  </p>
                </div>

                {/* Host Match Configuration */}
                <div className="p-4 sm:p-5 rounded-2xl bg-[var(--bg)] border border-[var(--border-dim)] space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold font-space text-[var(--text)] flex items-center gap-1.5">
                      <Settings className="w-3.5 h-3.5 text-[var(--terra)]" />
                      Match Settings
                    </span>
                    <span className="text-[10px] text-[var(--text-mute)] font-medium">
                      Host controls
                    </span>
                  </div>

                  {/* Match / Group Title (Optional) */}
                  <div className="space-y-1.5">
                    <label className="text-[11px] font-semibold text-[var(--text-dim)] flex items-center justify-between">
                      <span>Match Title (Optional)</span>
                      <span className="text-[10px] text-[var(--text-mute)] font-normal">e.g. Friday Hangout</span>
                    </label>
                    <input
                      type="text"
                      value={onlineRoomName}
                      onChange={(e) => setOnlineRoomName(e.target.value)}
                      placeholder="e.g. Friday Game Night"
                      maxLength={40}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--bg-card)] border border-[var(--border-dim)] text-xs font-space font-medium text-[var(--text)] focus:border-[var(--terra)] focus:outline-none placeholder:text-[var(--text-mute)]"
                    />
                  </div>

                  {/* Number of Teams Selector (2, 3, or 4 teams) */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-semibold text-[var(--text-dim)] flex items-center gap-1">
                        <Users className="w-3 h-3 text-[var(--text-mute)]" />
                        Number of Teams
                      </span>
                      <span className="font-mono font-bold text-[var(--terra)]">
                        {onlineTeamCount} Teams
                      </span>
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      {[2, 3, 4].map((count) => (
                        <button
                          key={count}
                          type="button"
                          onClick={() => setOnlineTeamCount(count)}
                          className={`py-2 px-2 rounded-xl text-xs font-space font-bold border transition-all cursor-pointer text-center ${
                            onlineTeamCount === count
                              ? "bg-[var(--terra)] border-[var(--terra)] text-white shadow-xs"
                              : "bg-[var(--bg-card)] border-[var(--border-dim)] text-[var(--text)] hover:border-[var(--text-dim)]"
                          }`}
                        >
                          {count === 2 ? "2 Teams" : count === 3 ? "3 Teams" : "4 Teams"}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Custom Team Names (Expandable) */}
                  <div className="space-y-1.5">
                    <button
                      type="button"
                      onClick={() => setShowAdvancedNaming(!showAdvancedNaming)}
                      className="text-[11px] font-bold text-[var(--terra)] hover:underline flex items-center gap-1 cursor-pointer"
                    >
                      <span>{showAdvancedNaming ? "Hide Custom Team Names" : "Customize Team Names"}</span>
                    </button>
                    {showAdvancedNaming && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                        <div>
                          <label className="text-[10px] font-semibold text-[var(--text-mute)] block mb-1">
                            Team 1 (Alpha) Name
                          </label>
                          <input
                            type="text"
                            value={onlineTeamAName}
                            onChange={(e) => setOnlineTeamAName(e.target.value)}
                            placeholder="Team Alpha"
                            maxLength={24}
                            className="w-full px-3 py-2 rounded-xl bg-[var(--bg-card)] border border-[var(--border-dim)] text-xs font-space font-medium text-[var(--text)] focus:border-[var(--terra)] focus:outline-none placeholder:text-[var(--text-mute)]"
                          />
                        </div>
                        <div>
                          <label className="text-[10px] font-semibold text-[var(--text-mute)] block mb-1">
                            Team 2 (Omega) Name
                          </label>
                          <input
                            type="text"
                            value={onlineTeamBName}
                            onChange={(e) => setOnlineTeamBName(e.target.value)}
                            placeholder="Team Omega"
                            maxLength={24}
                            className="w-full px-3 py-2 rounded-xl bg-[var(--bg-card)] border border-[var(--border-dim)] text-xs font-space font-medium text-[var(--text)] focus:border-[var(--olive)] focus:outline-none placeholder:text-[var(--text-mute)]"
                          />
                        </div>
                        {onlineTeamCount >= 3 && (
                          <div>
                            <label className="text-[10px] font-semibold text-[var(--text-mute)] block mb-1">
                              Team 3 (Delta) Name
                            </label>
                            <input
                              type="text"
                              value={onlineTeamCName}
                              onChange={(e) => setOnlineTeamCName(e.target.value)}
                              placeholder="Team Delta"
                              maxLength={24}
                              className="w-full px-3 py-2 rounded-xl bg-[var(--bg-card)] border border-[var(--border-dim)] text-xs font-space font-medium text-[var(--text)] focus:border-emerald-500 focus:outline-none placeholder:text-[var(--text-mute)]"
                            />
                          </div>
                        )}
                        {onlineTeamCount >= 4 && (
                          <div>
                            <label className="text-[10px] font-semibold text-[var(--text-mute)] block mb-1">
                              Team 4 (Sigma) Name
                            </label>
                            <input
                              type="text"
                              value={onlineTeamDName}
                              onChange={(e) => setOnlineTeamDName(e.target.value)}
                              placeholder="Team Sigma"
                              maxLength={24}
                              className="w-full px-3 py-2 rounded-xl bg-[var(--bg-card)] border border-[var(--border-dim)] text-xs font-space font-medium text-[var(--text)] focus:border-amber-500 focus:outline-none placeholder:text-[var(--text-mute)]"
                            />
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Speaking Duration Selector: 30s vs 45s vs 60s */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-semibold text-[var(--text-dim)] flex items-center gap-1">
                        <Clock className="w-3 h-3 text-[var(--text-mute)]" />
                        Speaking Time
                      </span>
                      <span className="font-mono font-bold text-[var(--terra)]">
                        {onlineTimerSeconds}s
                      </span>
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      <button
                        type="button"
                        onClick={() => setOnlineTimerSeconds(30)}
                        className={`py-2 px-2 rounded-xl text-xs font-space font-bold border transition-all cursor-pointer text-center ${
                          onlineTimerSeconds === 30
                            ? "bg-[var(--terra)] border-[var(--terra)] text-white shadow-xs"
                            : "bg-[var(--bg-card)] border-[var(--border-dim)] text-[var(--text)] hover:border-[var(--text-dim)]"
                        }`}
                      >
                        30s
                      </button>
                      <button
                        type="button"
                        onClick={() => setOnlineTimerSeconds(45)}
                        className={`py-2 px-2 rounded-xl text-xs font-space font-bold border transition-all cursor-pointer text-center ${
                          onlineTimerSeconds === 45
                            ? "bg-[var(--terra)] border-[var(--terra)] text-white shadow-xs"
                            : "bg-[var(--bg-card)] border-[var(--border-dim)] text-[var(--text)] hover:border-[var(--text-dim)]"
                        }`}
                      >
                        45s
                      </button>
                      <button
                        type="button"
                        onClick={() => setOnlineTimerSeconds(60)}
                        className={`py-2 px-2 rounded-xl text-xs font-space font-bold border transition-all cursor-pointer text-center ${
                          onlineTimerSeconds === 60
                            ? "bg-[var(--terra)] border-[var(--terra)] text-white shadow-xs"
                            : "bg-[var(--bg-card)] border-[var(--border-dim)] text-[var(--text)] hover:border-[var(--text-dim)]"
                        }`}
                      >
                        60s
                      </button>
                    </div>
                  </div>

                  {/* Target Score Selector */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-semibold text-[var(--text-dim)] flex items-center gap-1">
                        <Target className="w-3 h-3 text-[var(--text-mute)]" />
                        Score to Win
                      </span>
                      <span className="font-mono font-bold text-[var(--olive)]">
                        First to {onlineScoreGoal} pts
                      </span>
                    </div>
                    <div className="grid grid-cols-3 sm:grid-cols-5 gap-1.5">
                      {[20, 30, 50, 75, 100].map((pts) => (
                        <button
                          key={pts}
                          type="button"
                          onClick={() => setOnlineScoreGoal(pts)}
                          className={`py-1.5 px-1.5 rounded-xl text-xs font-space font-bold border transition-all cursor-pointer text-center ${
                            onlineScoreGoal === pts
                              ? "bg-[var(--olive)] border-[var(--olive)] text-white shadow-xs"
                              : "bg-[var(--bg-card)] border-[var(--border-dim)] text-[var(--text)] hover:border-[var(--text-dim)]"
                          }`}
                        >
                          {pts} pts
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Buzzer Sound Effect Selector */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-semibold text-[var(--text-dim)] flex items-center gap-1">
                        <Volume2 className="w-3 h-3 text-[var(--text-mute)]" />
                        Buzzer Sound
                      </span>
                      <span className="text-[10px] text-[var(--text-mute)] font-normal">
                        Tap to preview
                      </span>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                      {BUZZER_OPTIONS.map((opt) => {
                        const isSelected = onlineBuzzerSound === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => {
                              setOnlineBuzzerSound(opt.id);
                              playBuzzerSound(opt.id);
                            }}
                            className={`p-2 rounded-xl border text-left transition-all cursor-pointer flex flex-col justify-between ${
                              isSelected
                                ? "bg-[var(--terra)]/10 border-[var(--terra)] text-[var(--text)] shadow-xs ring-1 ring-[var(--terra)]"
                                : "bg-[var(--bg-card)] border-[var(--border-dim)] text-[var(--text-dim)] hover:border-[var(--text-dim)] hover:text-[var(--text)]"
                            }`}
                          >
                            <div className="flex items-center justify-between w-full mb-1">
                              <span className="text-base">{opt.icon}</span>
                              {isSelected ? (
                                <Volume2 size={12} className="text-[var(--terra)]" />
                              ) : (
                                <span className="text-[9px] text-[var(--text-mute)] opacity-60 inline-flex items-center gap-0.5">
                                  <Volume2 size={9} /> Test
                                </span>
                              )}
                            </div>
                            <div>
                              <div className="text-xs font-bold font-space text-[var(--text)] leading-tight">
                                {opt.label}
                              </div>
                              <div className="text-[9px] text-[var(--text-mute)] line-clamp-1 mt-0.5">
                                {opt.description}
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="pt-2 border-t border-[var(--border-dim)]/60 text-[10px] text-[var(--text-mute)] flex items-center gap-1.5">
                    <Lock className="w-3 h-3 shrink-0" />
                    <span>Late joiners can spectate and join in the next round.</span>
                  </div>
                </div>

                {onlineJoinError && (
                  <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-500 text-xs font-medium">
                    {onlineJoinError}
                  </div>
                )}
              </div>

              <motion.button
                whileHover={{ scale: 1.01 }}
                whileTap={{ scale: 0.99 }}
                onClick={handleCreateOnlineRoom}
                disabled={isCreatingOnline}
                className="w-full bg-[var(--terra)] text-white py-3.5 rounded-2xl font-space font-bold text-sm shadow-md hover:opacity-95 flex items-center justify-center gap-2 cursor-pointer transition disabled:opacity-50"
              >
                {isCreatingOnline ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Creating Room...
                  </>
                ) : (
                  <span>Create Room &amp; Invite Friends</span>
                )}
              </motion.button>
            </div>

            {/* Join Existing Room Card */}
            <div className="surface rounded-3xl p-6 sm:p-8 border border-[var(--border-dim)] space-y-6 shadow-sm flex flex-col justify-between">
              <div className="space-y-4">
                <div className="p-3 rounded-2xl bg-[var(--olive)]/10 text-[var(--olive)] w-fit">
                  <Users className="w-6 h-6" />
                </div>

                <div className="space-y-1.5">
                  <h2 className="font-space font-extrabold text-2xl text-[var(--text)]">
                    Join a Match
                  </h2>
                  <p className="text-xs text-[var(--text-dim)] leading-relaxed">
                    Enter the room code from your host to jump into the lobby.
                  </p>
                </div>

                <form onSubmit={handleJoinOnlineRoom} className="space-y-3 pt-2">
                  <div>
                    <label className="text-xs uppercase tracking-wider font-bold text-[var(--text-mute)] block mb-1.5">
                      Room Code
                    </label>
                    <input
                      type="text"
                      value={onlineJoinCode}
                      onChange={(e) => setOnlineJoinCode(e.target.value.toUpperCase())}
                      placeholder="e.g. FEY-9K2P"
                      maxLength={10}
                      className="w-full px-4 py-3.5 rounded-xl bg-[var(--bg-card)] border border-[var(--border-dim)] text-lg font-space font-extrabold tracking-wider text-[var(--text)] focus:border-[var(--olive)] focus:outline-none uppercase placeholder:text-xs placeholder:font-normal placeholder:tracking-normal placeholder:text-[var(--text-mute)]"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={!onlineJoinCode.trim()}
                    className="w-full bg-[var(--olive)] text-white py-3.5 rounded-xl font-space font-bold text-sm shadow-sm hover:opacity-90 flex items-center justify-center gap-2 cursor-pointer transition disabled:opacity-50"
                  >
                    <span>Join Room</span>
                  </button>
                </form>
              </div>

              <div className="p-3 rounded-xl bg-[var(--bg)] border border-[var(--border-dim)] text-[11px] text-[var(--text-dim)] text-center">
                Tip: You can also tap the invite link shared by your host to join directly.
              </div>
            </div>
          </div>

          {/* Active Matches (In Progress) */}
          {activeRooms.length > 0 && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <span className="relative flex h-2.5 w-2.5">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500"></span>
                  </span>
                  <h3 className="font-space font-extrabold text-lg text-[var(--text)]">
                    Active Matches (In Progress)
                  </h3>
                  <span className="text-[11px] px-2.5 py-0.5 rounded-full font-bold bg-emerald-500/10 text-emerald-600 border border-emerald-500/20">
                    {activeRooms.length} {activeRooms.length === 1 ? "match" : "matches"}
                  </span>
                </div>
                <p className="text-xs text-[var(--text-dim)] hidden sm:block">
                  Pick up right where your match was left off
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {activeRooms.map((room) => {
                  const statusLabel =
                    room.status === "lobby"
                      ? "In Lobby"
                      : room.status === "round_end"
                      ? `Round ${room.roundNumber} Intermission`
                      : `Round ${room.roundNumber} In Progress`;

                  const teamAName = room.teamAName || "Team Alpha";
                  const teamBName = room.teamBName || "Team Omega";

                  return (
                    <div
                      key={room.roomCode}
                      className="surface rounded-2xl p-5 border border-[var(--border-dim)] hover:border-[var(--terra)]/40 transition shadow-xs flex flex-col justify-between space-y-4 relative group"
                    >
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          removeArticulateRoom(room.roomCode);
                        }}
                        className="absolute top-4 right-4 text-[var(--text-mute)] hover:text-red-500 p-1 rounded-lg hover:bg-[var(--bg)] transition cursor-pointer"
                        title="Dismiss match"
                        aria-label="Dismiss match"
                      >
                        <X className="w-4 h-4" />
                      </button>

                      <div className="space-y-2">
                        <div className="flex items-center gap-2 pr-6 flex-wrap">
                          {room.roomName ? (
                            <>
                              <span className="font-space font-extrabold text-base text-[var(--text)] truncate max-w-[200px]" title={room.roomName}>
                                {room.roomName}
                              </span>
                              <span className="font-mono text-xs font-bold text-[var(--text-mute)] bg-[var(--bg-card)] px-2 py-0.5 rounded-md border border-[var(--border-dim)]">
                                {room.roomCode}
                              </span>
                            </>
                          ) : (
                            <span className="font-space font-extrabold text-lg tracking-wider text-[var(--text)]">
                              {room.roomCode}
                            </span>
                          )}
                          <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 border border-emerald-500/20">
                            {statusLabel}
                          </span>
                        </div>

                        <div className="flex items-center gap-3 text-xs text-[var(--text-dim)] flex-wrap">
                          <span>Host: <strong className="text-[var(--text)]">{room.hostName && room.hostName !== "Scholar" && room.hostName !== "Scholar Host" ? room.hostName : "Host"}</strong></span>
                          <span>•</span>
                          <span>{room.date}</span>
                          {room.myTeam && (
                            <>
                              <span>•</span>
                              <span className="font-bold text-[var(--terra)]">
                                {room.myTeam === "A" ? teamAName : teamBName}
                              </span>
                            </>
                          )}
                        </div>

                        <div className="p-3 rounded-xl bg-[var(--bg)] border border-[var(--border-dim)] flex items-center justify-between text-xs font-space">
                          <div className="flex items-center gap-2 truncate">
                            <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: room.teamAColor || "var(--terra)" }} />
                            <span className="font-bold text-[var(--text)] truncate max-w-[90px]">{teamAName}</span>
                            <span className="font-extrabold text-sm text-[var(--terra)]">{room.scoreA}</span>
                          </div>
                          <span className="text-[var(--text-mute)] text-xs font-normal px-2 shrink-0">vs</span>
                          <div className="flex items-center gap-2 truncate justify-end">
                            <span className="font-extrabold text-sm text-[var(--olive)]">{room.scoreB}</span>
                            <span className="font-bold text-[var(--text)] truncate max-w-[90px]">{teamBName}</span>
                            <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: room.teamBColor || "var(--olive)" }} />
                          </div>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => router.push(`/play/room/${room.roomCode}`)}
                        className="w-full bg-[var(--terra)] text-white py-2.5 px-4 rounded-xl font-space font-bold text-xs shadow-sm hover:opacity-95 flex items-center justify-center gap-2 cursor-pointer transition"
                      >
                        <Play className="w-3.5 h-3.5 fill-current" />
                        Resume Match
                        <ChevronRight className="w-4 h-4 ml-auto" />
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Match History (Completed Games) */}
          {completedRooms.length > 0 && (
            <div className="space-y-4 pt-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Trophy className="w-4 h-4 text-[var(--gold)]" />
                  <h3 className="font-space font-extrabold text-base text-[var(--text)]">
                    Recent Completed Matches
                  </h3>
                </div>
                <span className="text-xs text-[var(--text-dim)]">
                  {completedRooms.length} completed
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {completedRooms.slice(0, 4).map((room) => {
                  const nameA = room.teamAName || "Team Alpha";
                  const nameB = room.teamBName || "Team Omega";
                  const winner =
                    room.scoreA > room.scoreB
                      ? `${nameA} Won`
                      : room.scoreB > room.scoreA
                      ? `${nameB} Won`
                      : "Tie Game";
                  const participantCount = room.totalParticipants || room.participants?.length || 2;

                  return (
                    <div
                      key={room.roomCode}
                      className="surface rounded-2xl p-4 border border-[var(--border-dim)] flex flex-col justify-between relative group hover:border-[var(--olive)]/30 transition-all shadow-sm"
                    >
                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            {room.roomName ? (
                              <span className="font-space font-bold text-sm text-[var(--text)] truncate max-w-[140px]" title={room.roomName}>
                                {room.roomName}
                              </span>
                            ) : null}
                            <span className="font-mono text-xs font-bold text-[var(--text-dim)] px-1.5 py-0.5 rounded bg-[var(--bg-card)] border border-[var(--border-dim)]">
                              {room.roomCode}
                            </span>
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[var(--gold)]/10 text-[var(--gold)] border border-[var(--gold)]/20 truncate max-w-[130px]">
                              {winner}
                            </span>
                          </div>

                          <button
                            type="button"
                            onClick={() => removeArticulateRoom(room.roomCode)}
                            className="text-[var(--text-mute)] hover:text-red-500 p-1.5 rounded-lg hover:bg-[var(--bg)] transition cursor-pointer"
                            title="Dismiss"
                            aria-label="Dismiss match from history"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        <div className="text-xs text-[var(--text-dim)] font-space">
                          Final: <strong className="text-[var(--terra)]">{nameA} {room.scoreA}</strong> — <strong className="text-[var(--olive)]">{room.scoreB} {nameB}</strong> • {room.date}
                        </div>

                        {/* Badges: Participants & Time Spent */}
                        <div className="flex items-center gap-2 flex-wrap pt-0.5">
                          <span className="inline-flex items-center gap-1 text-[11px] font-space font-medium text-[var(--text-dim)] bg-[var(--bg-card)] px-2 py-0.5 rounded-md border border-[var(--border-dim)]">
                            <Users className="w-3 h-3 text-[var(--olive)]" />
                            {participantCount} {participantCount === 1 ? "Player" : "Players"}
                          </span>
                          <span className="inline-flex items-center gap-1 text-[11px] font-space font-medium text-[var(--text-dim)] bg-[var(--bg-card)] px-2 py-0.5 rounded-md border border-[var(--border-dim)]">
                            <Clock className="w-3 h-3 text-[var(--gold)]" />
                            {formatMatchDuration(getPlausibleDuration(room.durationSeconds, room))}
                          </span>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleOpenCompletedMatch(room)}
                        className="w-full mt-3 bg-[var(--olive)]/10 hover:bg-[var(--olive)]/20 text-[var(--olive)] py-2 px-3 rounded-xl font-space font-bold text-xs flex items-center justify-center gap-1.5 transition cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        View Board & Recap
                        <ChevronRight className="w-3.5 h-3.5 ml-auto" />
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-6">
          {/* Paused / In-Progress Match Card */}
          {hasResumableGame && (
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              className="surface rounded-3xl p-6 sm:p-7 border-2 border-[var(--olive)]/35 bg-gradient-to-br from-[var(--olive)]/10 via-[var(--bg-card)] to-[var(--bg)] space-y-4 shadow-sm"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="p-3 rounded-2xl bg-[var(--olive)] text-white shadow-xs">
                    <Pause className="w-5 h-5 fill-current" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h2 className="font-space font-extrabold text-xl text-[var(--text)]">
                        {gameTitle || "Fey Game Night"}
                      </h2>
                      <span className="text-[10px] uppercase font-bold tracking-wider px-2.5 py-0.5 rounded-full bg-[var(--olive)]/15 text-[var(--olive)] border border-[var(--olive)]/30">
                        In-Progress Match Paused
                      </span>
                    </div>
                    <p className="text-xs text-[var(--text-dim)] mt-0.5">
                      Round {currentRoundIndex + 1}{numberOfRounds !== 999 ? ` of ${numberOfRounds}` : ""} • Next Speaker:{" "}
                      <strong className="text-[var(--text)]">
                        {activeSpeaker || turnOrder[currentTurnIndex]?.name || "Speaker"}
                      </strong>{" "}
                      ({turnOrder[currentTurnIndex] ? getTeamName(turnOrder[currentTurnIndex].team) : ""})
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      if (confirm("Discard this in-progress game? Match progress will be cleared.")) {
                        discardSavedGame();
                      }
                    }}
                    className="px-3.5 py-2.5 rounded-xl border border-red-500/20 hover:bg-red-500/10 text-red-500 text-xs font-space font-bold transition cursor-pointer"
                  >
                    Discard Match
                  </button>
                  <motion.button
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    type="button"
                    onClick={() => {
                      resumeGame();
                    }}
                    className="px-5 py-2.5 bg-[var(--olive)] text-white rounded-xl font-space font-extrabold text-xs shadow-md hover:shadow-lg flex items-center gap-2 cursor-pointer transition"
                  >
                    <Play className="w-3.5 h-3.5 fill-current" />
                    Resume Match
                    <ArrowRight className="w-4 h-4 ml-1" />
                  </motion.button>
                </div>
              </div>

              {/* Scoreboard Preview Bar */}
              <div className="p-3 sm:p-4 rounded-2xl bg-[var(--bg)] border border-[var(--border-dim)] flex items-center justify-between text-xs font-space flex-wrap gap-2">
                {getActiveTeams().map((t) => (
                  <div key={t.id} className="flex items-center gap-2">
                    <span className="w-3 h-3 rounded-full shrink-0" style={{ backgroundColor: t.color }} />
                    <span className="font-bold text-[var(--text)] truncate max-w-[120px]">{t.name}</span>
                    <span className="font-extrabold text-sm" style={{ color: t.color }}>{getScore(t.id)} pts</span>
                  </div>
                ))}
                <div className="text-[11px] font-medium text-[var(--text-mute)] px-3 text-center">
                  Target: {scoreGoal} pts
                </div>
              </div>
            </motion.div>
          )}

          {/* Pass-the-Phone Quick Helper Banner */}
          <div className="surface rounded-2xl p-4 border border-[var(--olive)]/20 bg-[var(--olive)]/5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs shadow-xs">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-[var(--olive)]/15 text-[var(--olive)] shrink-0">
                <Smartphone className="w-4 h-4" />
              </div>
              <div>
                <span className="font-space font-bold text-[var(--text)]">Playing in the same room?</span>{" "}
                <span className="text-[var(--text-dim)]">Only 1 device needed. Pass the phone to each speaker when their turn comes up.</span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setShowGuideModal(true)}
              className="text-xs font-space font-bold text-[var(--olive)] hover:underline flex items-center gap-1 shrink-0 cursor-pointer self-end sm:self-auto"
            >
              <span>How Pass-the-Phone Works</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {/* Left Column: Game Rules & Settings */}
            <div className="md:col-span-2 space-y-6">
              <div className="surface rounded-3xl p-6 border border-[var(--border-dim)] space-y-6">
              <h2 className="font-space font-bold text-lg text-[var(--text)] flex items-center gap-2 pb-3 border-b border-[var(--border-dim)]">
                <Settings className="w-4 h-4 text-[var(--olive)]" /> Match Setup
              </h2>

              {/* Match Title Input */}
              <div className="space-y-1.5">
                <label className="text-xs uppercase tracking-wider font-bold text-[var(--text-mute)] flex items-center justify-between">
                  <span>Match Title (Optional)</span>
                  <span className="text-[10px] text-[var(--text-dim)] font-normal">e.g. Friday Hangout</span>
                </label>
                <input
                  type="text"
                  value={gameTitle}
                  onChange={(e) => setGameTitle(e.target.value)}
                  placeholder="e.g. Fey Game Night, Family Feud, Team Social"
                  maxLength={40}
                  className="w-full px-4 py-3 rounded-2xl bg-[var(--bg-card)] border border-[var(--border-dim)] text-xs font-space font-medium text-[var(--text)] focus:border-[var(--olive)] focus:outline-none placeholder:text-[var(--text-mute)]"
                />
              </div>

            {/* Game Mode Selector */}
            <div className="space-y-2">
              <label className="text-xs uppercase tracking-wider font-bold text-[var(--text-mute)]">Game Mode</label>
              <div className="grid grid-cols-2 gap-3">
                {[
                  { id: "classic", name: "Classic Articulate", desc: "Teammates guess the words described by the active speaker" },
                  { id: "masterchef", name: "Masterchef Challenge", desc: "One describer for both teams; first team to guess wins the point" }
                ].map((mode) => (
                  <button
                    key={mode.id}
                    type="button"
                    onClick={() => setGameMode(mode.id as "classic" | "masterchef")}
                    className={`p-3 rounded-2xl font-space transition-all border text-left flex flex-col justify-between h-20 cursor-pointer ${
                      gameMode === mode.id
                        ? "bg-[var(--olive)] border-[var(--olive)] text-white shadow-sm"
                        : "bg-[var(--bg-card)] border-[var(--border-dim)] text-[var(--text)] hover:bg-[var(--border-dim)]/20"
                    }`}
                  >
                    <span className="font-extrabold text-xs block">{mode.name}</span>
                    <span className={`text-[9px] leading-tight block mt-1 ${gameMode === mode.id ? "text-white/80" : "text-[var(--text-mute)]"}`}>
                      {mode.desc}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            {/* Timer Selection */}
            <div className="space-y-2">
              <label className="text-xs uppercase tracking-wider font-bold text-[var(--text-mute)]">Round Timer</label>
              <div className="grid grid-cols-3 gap-3">
                {[30, 45, 60].map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setTimerSeconds(s)}
                    className={`py-3 rounded-2xl font-space font-bold transition-all border ${
                      timerSeconds === s
                        ? "bg-[var(--olive)] border-[var(--olive)] text-white shadow-sm"
                        : "bg-[var(--bg-card)] border-[var(--border-dim)] text-[var(--text)] hover:bg-[var(--border-dim)]/20"
                    }`}
                  >
                    {s}s
                  </button>
                ))}
              </div>
            </div>

            {/* Rounds Selector */}
            <div className="space-y-2">
              <div className="flex justify-between items-center">
                <label className="text-xs uppercase tracking-wider font-bold text-[var(--text-mute)]">Number of Rounds</label>
                <span className="text-[10px] text-[var(--text-dim)]">Game ends when rounds complete or target score is reached</span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-3">
                {[
                  { value: 3, label: "3 Rounds" },
                  { value: 5, label: "5 Rounds" },
                  { value: 10, label: "10 Rounds" },
                  { value: 999, label: "🏁 Until Finish" }
                ].map((r) => (
                  <button
                    key={r.value}
                    type="button"
                    onClick={() => setNumberOfRounds(r.value)}
                    className={`py-3 px-2 rounded-2xl font-space font-bold text-xs transition-all border cursor-pointer ${
                      numberOfRounds === r.value
                        ? "bg-[var(--olive)] border-[var(--olive)] text-white shadow-sm"
                        : "bg-[var(--bg-card)] border-[var(--border-dim)] text-[var(--text)] hover:bg-[var(--border-dim)]/20"
                    }`}
                  >
                    {r.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Difficulty Selector */}
            <div className="space-y-2">
              <label className="text-xs uppercase tracking-wider font-bold text-[var(--text-mute)]">Word Difficulty</label>
              <div className="grid grid-cols-3 gap-3">
                {(["easy", "mixed", "hard"] as const).map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setDifficulty(d)}
                    className={`py-3 rounded-2xl font-space font-bold capitalize transition-all border cursor-pointer ${
                      difficulty === d
                        ? "bg-[var(--olive)] border-[var(--olive)] text-white shadow-sm"
                        : "bg-[var(--bg-card)] border-[var(--border-dim)] text-[var(--text)] hover:bg-[var(--border-dim)]/20"
                    }`}
                  >
                    {d}
                  </button>
                ))}
              </div>
            </div>

            {/* Score Goal Selector */}
            <div className="space-y-2">
              <div className="flex justify-between items-center">
                <label className="text-xs uppercase tracking-wider font-bold text-[var(--text-mute)]">Target Score (Spaces to Finish)</label>
                <span className="text-[10px] text-[var(--text-dim)]">Board size & winning goal</span>
              </div>
              <div className="grid grid-cols-3 gap-3">
                {[
                  { goal: 30, label: "30 pts (Quick)" },
                  { goal: 50, label: "50 pts (Standard)" },
                  { goal: 100, label: "100 pts (Marathon)" }
                ].map((g) => (
                  <button
                    key={g.goal}
                    type="button"
                    onClick={() => {
                      setScoreGoal(g.goal);
                      // Auto-suggest reasonable rounds for 100 pts if set to low rounds
                      if (g.goal === 100 && (numberOfRounds === 3 || numberOfRounds === 5)) {
                        setNumberOfRounds(999); // Switch to 'Until Finish'
                      }
                    }}
                    className={`py-3 px-2 rounded-2xl font-space font-bold text-xs transition-all border cursor-pointer ${
                      scoreGoal === g.goal
                        ? "bg-[var(--olive)] border-[var(--olive)] text-white shadow-sm"
                        : "bg-[var(--bg-card)] border-[var(--border-dim)] text-[var(--text)] hover:bg-[var(--border-dim)]/20"
                    }`}
                  >
                    {g.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Buzzer Sound Effect Selector */}
            <div className="space-y-2">
              <div className="flex justify-between items-center">
                <label className="text-xs uppercase tracking-wider font-bold text-[var(--text-mute)] flex items-center gap-1.5">
                  <Volume2 className="w-3.5 h-3.5 text-[var(--terra)]" /> Buzzer Sound Effect
                </label>
                <button
                  type="button"
                  onClick={() => playBuzzerSound(buzzerSound)}
                  className="text-[11px] font-bold text-[var(--olive)] hover:underline flex items-center gap-1 cursor-pointer"
                  title="Preview buzzer sound"
                >
                  Preview ({BUZZER_OPTIONS.find((b) => b.id === buzzerSound)?.icon || "🚨"})
                </button>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {BUZZER_OPTIONS.map((opt) => {
                  const isSelected = buzzerSound === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        setBuzzerSound(opt.id);
                        playBuzzerSound(opt.id);
                      }}
                      className={`p-2.5 rounded-2xl border text-left transition flex items-center gap-2 cursor-pointer ${
                        isSelected
                          ? "bg-[var(--olive)] text-white border-[var(--olive)] shadow-xs"
                          : "bg-[var(--bg-card)] border-[var(--border-dim)] hover:border-[var(--border-strong)] text-[var(--text)]"
                      }`}
                    >
                      <span className="text-lg shrink-0">{opt.icon}</span>
                      <div className="min-w-0">
                        <div className={`text-xs font-space font-bold truncate ${isSelected ? "text-white" : "text-[var(--text)]"}`}>
                          {opt.label}
                        </div>
                        <div className={`text-[10px] truncate ${isSelected ? "text-white/80" : "text-[var(--text-mute)]"}`}>
                          {opt.description}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Categories Selection */}
            <div className="space-y-3">
              <div className="flex justify-between items-center">
                <label className="text-xs uppercase tracking-wider font-bold text-[var(--text-mute)]">Word Categories</label>
                <div className="flex gap-2">
                  <button
                    onClick={() => setSelectedCategories([...GAME_CATEGORIES])}
                    className="text-[10px] uppercase font-bold text-[var(--olive)] hover:underline"
                  >
                    Select All
                  </button>
                  <span className="text-[10px] text-[var(--text-mute)]">|</span>
                  <button
                    onClick={() => setSelectedCategories(["Random"])}
                    className="text-[10px] uppercase font-bold text-[var(--olive)] hover:underline"
                  >
                    Clear
                  </button>
                </div>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {GAME_CATEGORIES.map((cat) => {
                  const active = selectedCategories.includes(cat);
                  const color = CATEGORY_COLORS[cat];
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => toggleCategory(cat)}
                      className={`flex items-center gap-2 p-3 rounded-2xl text-left border transition-all ${
                        active
                          ? "bg-[var(--bg-card)] shadow-sm font-semibold"
                          : "opacity-45 hover:opacity-75"
                      }`}
                      style={{
                        borderColor: active ? color : "var(--border-dim)",
                        borderWidth: active ? "2px" : "1px"
                      }}
                    >
                      <span className="text-lg">{CATEGORY_ICONS[cat]}</span>
                      <div className="flex flex-col">
                        <span className="text-xs text-[var(--text)]">{cat}</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        {/* Right Column: Teams roster setting */}
        <div className="space-y-6">
          <div className="surface rounded-3xl p-6 border border-[var(--border-dim)] flex flex-col gap-6">
            <div className="flex justify-between items-center pb-3 border-b border-[var(--border-dim)]">
              <h2 className="font-space font-bold text-base text-[var(--text)] flex items-center gap-2">
                <Users className="w-4 h-4 text-[var(--terra)]" /> Team Rosters
              </h2>

              <button
                type="button"
                onClick={shufflePlayers}
                disabled={
                  playersA.length +
                    playersB.length +
                    (teamCount >= 3 ? playersC.length : 0) +
                    (teamCount >= 4 ? playersD.length : 0) <
                  teamCount
                }
                className="text-xs font-space font-bold px-3 py-1.5 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-card)] hover:bg-[var(--border-dim)]/40 text-[var(--text)] transition cursor-pointer flex items-center gap-1.5 disabled:opacity-40"
                title="Randomly divide players evenly between all active teams"
              >
                🎲 Shuffle Teams
              </button>
            </div>

            {/* 2, 3, or 4 Teams Selector */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-[var(--text-mute)] uppercase tracking-wider text-[10px]">
                  Competing Teams
                </span>
                <span className="font-mono font-bold text-xs text-[var(--terra)]">
                  {teamCount} Teams
                </span>
              </div>
              <div className="grid grid-cols-3 gap-1.5 p-1 bg-[var(--bg-card)] rounded-2xl border border-[var(--border-dim)]">
                {[2, 3, 4].map((count) => (
                  <button
                    key={count}
                    type="button"
                    onClick={() => setTeamCount(count)}
                    className={`py-2 rounded-xl text-xs font-space font-bold transition-all cursor-pointer text-center ${
                      teamCount === count
                        ? "bg-[var(--olive)] text-white shadow-xs"
                        : "text-[var(--text-dim)] hover:text-[var(--text)] hover:bg-[var(--bg)]"
                    }`}
                  >
                    {count === 2 ? "2 Teams" : count === 3 ? "3 Teams" : "4 Teams"}
                  </button>
                ))}
              </div>
            </div>

            {/* Team A */}
            <div className="space-y-3">
              <div className="flex justify-between items-center gap-2">
                <input
                  type="text"
                  value={teamNameA}
                  onChange={(e) => setTeamNames(e.target.value, teamNameB, teamNameC, teamNameD)}
                  placeholder="Team Alpha"
                  maxLength={24}
                  className="text-xs font-bold uppercase tracking-wider bg-transparent border-b border-transparent hover:border-[var(--border-dim)] focus:border-[var(--active-color)] focus:outline-none transition-colors max-w-[180px]"
                  style={{ color: colorA, "--active-color": colorA } as React.CSSProperties}
                  title="Click to rename Team A"
                />
                <div className="w-3.5 h-3.5 rounded-full shrink-0" style={{ backgroundColor: colorA }} />
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="Player name..."
                  value={inputA}
                  onChange={(e) => setInputA(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && addPlayerA()}
                  className="flex-1 px-4 py-2 text-xs rounded-xl bg-[var(--bg-card)] border border-[var(--border-dim)] text-[var(--text)] focus:outline-none focus:border-[var(--active-color)]"
                  style={{ "--active-color": colorA } as React.CSSProperties}
                />
                <button
                  type="button"
                  onClick={addPlayerA}
                  className="p-2 text-white rounded-xl hover:opacity-90 cursor-pointer"
                  style={{ backgroundColor: colorA }}
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>

              {/* Team A Color Picker */}
              <div className="space-y-1.5 pb-2">
                <label className="text-[9px] uppercase font-bold tracking-wider text-[var(--text-mute)] block">Team Color</label>
                <div className="flex gap-2">
                  {AVAILABLE_COLORS.map((c) => {
                    const isSelected = colorA === c.hex;
                    const otherColorsA = [colorB, teamCount >= 3 ? colorC : null, teamCount >= 4 ? colorD : null].filter(Boolean);
                    const isTaken = otherColorsA.includes(c.hex);
                    return (
                      <button
                        key={c.hex}
                        type="button"
                        disabled={isTaken}
                        onClick={() => setColors(c.hex, colorB, colorC, colorD)}
                        className={`w-5.5 h-5.5 rounded-full border transition-all relative ${
                          isSelected ? "scale-110 shadow-sm border-[var(--text)]" : "opacity-80 border-transparent hover:opacity-100"
                        }`}
                        style={{
                          backgroundColor: c.hex,
                          cursor: isTaken ? "not-allowed" : "pointer",
                          opacity: isTaken ? 0.15 : 1
                        }}
                        title={isTaken ? `${c.name} (Taken)` : c.name}
                      />
                    );
                  })}
                </div>
              </div>

              <div className="space-y-1.5 max-h-[140px] overflow-y-auto pr-1">
                {playersA.length === 0 ? (
                  <p className="text-[10px] text-[var(--text-mute)] italic py-2 text-center">
                    No players added yet. Type a name above!
                  </p>
                ) : (
                  playersA.map((p, i) => (
                    <div key={i} className="flex justify-between items-center bg-[var(--bg-card)]/60 px-3 py-1.5 rounded-xl border border-[var(--border-dim)] text-xs">
                      <input
                        type="text"
                        value={p}
                        onChange={(e) => updatePlayerA(i, e.target.value)}
                        placeholder="Player name..."
                        className="text-[var(--text)] font-medium bg-transparent border-b border-transparent hover:border-[var(--border-dim)] focus:border-[var(--active-color)] focus:outline-none flex-1 py-0.5 text-xs mr-2"
                        style={{ "--active-color": colorA } as React.CSSProperties}
                        title="Click to rename player"
                      />
                      <button
                        type="button"
                        onClick={() => removePlayerA(i)}
                        className="text-[var(--text-mute)] hover:text-red-500 transition-colors cursor-pointer"
                        title="Remove player"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Team B */}
            <div className="space-y-3 pt-3 border-t border-[var(--border-dim)]/60">
              <div className="flex justify-between items-center gap-2">
                <input
                  type="text"
                  value={teamNameB}
                  onChange={(e) => setTeamNames(teamNameA, e.target.value, teamNameC, teamNameD)}
                  placeholder="Team Omega"
                  maxLength={24}
                  className="text-xs font-bold uppercase tracking-wider bg-transparent border-b border-transparent hover:border-[var(--border-dim)] focus:border-[var(--active-color)] focus:outline-none transition-colors max-w-[180px]"
                  style={{ color: colorB, "--active-color": colorB } as React.CSSProperties}
                  title="Click to rename Team B"
                />
                <div className="w-3.5 h-3.5 rounded-full shrink-0" style={{ backgroundColor: colorB }} />
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="Player name..."
                  value={inputB}
                  onChange={(e) => setInputB(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && addPlayerB()}
                  className="flex-1 px-4 py-2 text-xs rounded-xl bg-[var(--bg-card)] border border-[var(--border-dim)] text-[var(--text)] focus:outline-none focus:border-[var(--active-color)]"
                  style={{ "--active-color": colorB } as React.CSSProperties}
                />
                <button
                  type="button"
                  onClick={addPlayerB}
                  className="p-2 text-white rounded-xl hover:opacity-90 cursor-pointer"
                  style={{ backgroundColor: colorB }}
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>

              {/* Team B Color Picker */}
              <div className="space-y-1.5 pb-2">
                <label className="text-[9px] uppercase font-bold tracking-wider text-[var(--text-mute)] block">Team Color</label>
                <div className="flex gap-2">
                  {AVAILABLE_COLORS.map((c) => {
                    const isSelected = colorB === c.hex;
                    const otherColorsB = [colorA, teamCount >= 3 ? colorC : null, teamCount >= 4 ? colorD : null].filter(Boolean);
                    const isTaken = otherColorsB.includes(c.hex);
                    return (
                      <button
                        key={c.hex}
                        type="button"
                        disabled={isTaken}
                        onClick={() => setColors(colorA, c.hex, colorC, colorD)}
                        className={`w-5.5 h-5.5 rounded-full border transition-all relative ${
                          isSelected ? "scale-110 shadow-sm border-[var(--text)]" : "opacity-80 border-transparent hover:opacity-100"
                        }`}
                        style={{
                          backgroundColor: c.hex,
                          cursor: isTaken ? "not-allowed" : "pointer",
                          opacity: isTaken ? 0.15 : 1
                        }}
                        title={isTaken ? `${c.name} (Taken)` : c.name}
                      />
                    );
                  })}
                </div>
              </div>

              <div className="space-y-1.5 max-h-[140px] overflow-y-auto pr-1">
                {playersB.length === 0 ? (
                  <p className="text-[10px] text-[var(--text-mute)] italic py-2 text-center">
                    No players added yet. Type a name above!
                  </p>
                ) : (
                  playersB.map((p, i) => (
                    <div key={i} className="flex justify-between items-center bg-[var(--bg-card)]/60 px-3 py-1.5 rounded-xl border border-[var(--border-dim)] text-xs">
                      <input
                        type="text"
                        value={p}
                        onChange={(e) => updatePlayerB(i, e.target.value)}
                        placeholder="Player name..."
                        className="text-[var(--text)] font-medium bg-transparent border-b border-transparent hover:border-[var(--border-dim)] focus:border-[var(--active-color)] focus:outline-none flex-1 py-0.5 text-xs mr-2"
                        style={{ "--active-color": colorB } as React.CSSProperties}
                        title="Click to rename player"
                      />
                      <button
                        type="button"
                        onClick={() => removePlayerB(i)}
                        className="text-[var(--text-mute)] hover:text-red-500 transition-colors cursor-pointer"
                        title="Remove player"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Team C (Team Delta) */}
            {teamCount >= 3 && (
              <div className="space-y-3 pt-3 border-t border-[var(--border-dim)]/60">
                <div className="flex justify-between items-center gap-2">
                  <input
                    type="text"
                    value={teamNameC}
                    onChange={(e) => setTeamNames(teamNameA, teamNameB, e.target.value, teamNameD)}
                    placeholder="Team Delta"
                    maxLength={24}
                    className="text-xs font-bold uppercase tracking-wider bg-transparent border-b border-transparent hover:border-[var(--border-dim)] focus:border-[var(--active-color)] focus:outline-none transition-colors max-w-[180px]"
                    style={{ color: colorC, "--active-color": colorC } as React.CSSProperties}
                    title="Click to rename Team C"
                  />
                  <div className="w-3.5 h-3.5 rounded-full shrink-0" style={{ backgroundColor: colorC }} />
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    placeholder="Player name..."
                    value={inputC}
                    onChange={(e) => setInputC(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && addPlayerC()}
                    className="flex-1 px-4 py-2 text-xs rounded-xl bg-[var(--bg-card)] border border-[var(--border-dim)] text-[var(--text)] focus:outline-none focus:border-[var(--active-color)]"
                    style={{ "--active-color": colorC } as React.CSSProperties}
                  />
                  <button
                    type="button"
                    onClick={addPlayerC}
                    className="p-2 text-white rounded-xl hover:opacity-90 cursor-pointer"
                    style={{ backgroundColor: colorC }}
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>

                {/* Team C Color Picker */}
                <div className="space-y-1.5 pb-2">
                  <label className="text-[9px] uppercase font-bold tracking-wider text-[var(--text-mute)] block">Team Color</label>
                  <div className="flex gap-2">
                    {AVAILABLE_COLORS.map((c) => {
                      const isSelected = colorC === c.hex;
                      const otherColorsC = [colorA, colorB, teamCount >= 4 ? colorD : null].filter(Boolean);
                      const isTaken = otherColorsC.includes(c.hex);
                      return (
                        <button
                          key={c.hex}
                          type="button"
                          disabled={isTaken}
                          onClick={() => setColors(colorA, colorB, c.hex, colorD)}
                          className={`w-5.5 h-5.5 rounded-full border transition-all relative ${
                            isSelected ? "scale-110 shadow-sm border-[var(--text)]" : "opacity-80 border-transparent hover:opacity-100"
                          }`}
                          style={{
                            backgroundColor: c.hex,
                            cursor: isTaken ? "not-allowed" : "pointer",
                            opacity: isTaken ? 0.15 : 1
                          }}
                          title={isTaken ? `${c.name} (Taken)` : c.name}
                        />
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-1.5 max-h-[140px] overflow-y-auto pr-1">
                  {playersC.length === 0 ? (
                    <p className="text-[10px] text-[var(--text-mute)] italic py-2 text-center">
                      No players added yet. Type a name above!
                    </p>
                  ) : (
                    playersC.map((p, i) => (
                      <div key={i} className="flex justify-between items-center bg-[var(--bg-card)]/60 px-3 py-1.5 rounded-xl border border-[var(--border-dim)] text-xs">
                        <input
                          type="text"
                          value={p}
                          onChange={(e) => updatePlayerC(i, e.target.value)}
                          placeholder="Player name..."
                          className="text-[var(--text)] font-medium bg-transparent border-b border-transparent hover:border-[var(--border-dim)] focus:border-[var(--active-color)] focus:outline-none flex-1 py-0.5 text-xs mr-2"
                          style={{ "--active-color": colorC } as React.CSSProperties}
                          title="Click to rename player"
                        />
                        <button
                          type="button"
                          onClick={() => removePlayerC(i)}
                          className="text-[var(--text-mute)] hover:text-red-500 transition-colors cursor-pointer"
                          title="Remove player"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}

            {/* Team D (Team Sigma) */}
            {teamCount >= 4 && (
              <div className="space-y-3 pt-3 border-t border-[var(--border-dim)]/60">
                <div className="flex justify-between items-center gap-2">
                  <input
                    type="text"
                    value={teamNameD}
                    onChange={(e) => setTeamNames(teamNameA, teamNameB, teamNameC, e.target.value)}
                    placeholder="Team Sigma"
                    maxLength={24}
                    className="text-xs font-bold uppercase tracking-wider bg-transparent border-b border-transparent hover:border-[var(--border-dim)] focus:border-[var(--active-color)] focus:outline-none transition-colors max-w-[180px]"
                    style={{ color: colorD, "--active-color": colorD } as React.CSSProperties}
                    title="Click to rename Team D"
                  />
                  <div className="w-3.5 h-3.5 rounded-full shrink-0" style={{ backgroundColor: colorD }} />
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    placeholder="Player name..."
                    value={inputD}
                    onChange={(e) => setInputD(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && addPlayerD()}
                    className="flex-1 px-4 py-2 text-xs rounded-xl bg-[var(--bg-card)] border border-[var(--border-dim)] text-[var(--text)] focus:outline-none focus:border-[var(--active-color)]"
                    style={{ "--active-color": colorD } as React.CSSProperties}
                  />
                  <button
                    type="button"
                    onClick={addPlayerD}
                    className="p-2 text-white rounded-xl hover:opacity-90 cursor-pointer"
                    style={{ backgroundColor: colorD }}
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>

                {/* Team D Color Picker */}
                <div className="space-y-1.5 pb-2">
                  <label className="text-[9px] uppercase font-bold tracking-wider text-[var(--text-mute)] block">Team Color</label>
                  <div className="flex gap-2">
                    {AVAILABLE_COLORS.map((c) => {
                      const isSelected = colorD === c.hex;
                      const otherColorsD = [colorA, colorB, colorC].filter(Boolean);
                      const isTaken = otherColorsD.includes(c.hex);
                      return (
                        <button
                          key={c.hex}
                          type="button"
                          disabled={isTaken}
                          onClick={() => setColors(colorA, colorB, colorC, c.hex)}
                          className={`w-5.5 h-5.5 rounded-full border transition-all relative ${
                            isSelected ? "scale-110 shadow-sm border-[var(--text)]" : "opacity-80 border-transparent hover:opacity-100"
                          }`}
                          style={{
                            backgroundColor: c.hex,
                            cursor: isTaken ? "not-allowed" : "pointer",
                            opacity: isTaken ? 0.15 : 1
                          }}
                          title={isTaken ? `${c.name} (Taken)` : c.name}
                        />
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-1.5 max-h-[140px] overflow-y-auto pr-1">
                  {playersD.length === 0 ? (
                    <p className="text-[10px] text-[var(--text-mute)] italic py-2 text-center">
                      No players added yet. Type a name above!
                    </p>
                  ) : (
                    playersD.map((p, i) => (
                      <div key={i} className="flex justify-between items-center bg-[var(--bg-card)]/60 px-3 py-1.5 rounded-xl border border-[var(--border-dim)] text-xs">
                        <input
                          type="text"
                          value={p}
                          onChange={(e) => updatePlayerD(i, e.target.value)}
                          placeholder="Player name..."
                          className="text-[var(--text)] font-medium bg-transparent border-b border-transparent hover:border-[var(--border-dim)] focus:border-[var(--active-color)] focus:outline-none flex-1 py-0.5 text-xs mr-2"
                          style={{ "--active-color": colorD } as React.CSSProperties}
                          title="Click to rename player"
                        />
                        <button
                          type="button"
                          onClick={() => removePlayerD(i)}
                          className="text-[var(--text-mute)] hover:text-red-500 transition-colors cursor-pointer"
                          title="Remove player"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Launch Button */}
          <motion.button
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            onClick={handleLaunch}
            className="w-full bg-[var(--terra)] text-white py-4 rounded-2xl font-space font-extrabold text-base shadow-md hover:shadow-lg flex items-center justify-center gap-2 cursor-pointer"
          >
            Start Game <ArrowRight className="w-5 h-5" />
          </motion.button>
        </div>
      </div>
      </div>
      )}

      {/* Completed Match Board & Recap Modal */}
      <AnimatePresence>
        {selectedCompletedMatch && (
          <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 overflow-y-auto overscroll-contain">
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 16 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 16 }}
              className="surface border border-b-0 sm:border-b border-[var(--border-dim)] rounded-t-3xl sm:rounded-3xl p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:p-8 max-w-3xl w-full shadow-2xl space-y-6 sm:my-auto max-h-[92dvh] sm:max-h-[90dvh] overflow-y-auto overscroll-contain"
            >
              {/* Modal Header */}
              <div className="flex items-center justify-between pb-4 border-b border-[var(--border-dim)]">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-[var(--gold)]/10 text-[var(--gold)] flex items-center justify-center border border-[var(--gold)]/20">
                    <Trophy className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h2 className="font-space font-extrabold text-lg text-[var(--text)]">
                        {selectedCompletedMatch.roomName || "Match Board & Summary"}
                      </h2>
                      <span className="font-mono text-xs font-bold px-2 py-0.5 rounded-lg bg-[var(--bg-card)] border border-[var(--border-dim)] text-[var(--text-dim)]">
                        {selectedCompletedMatch.roomCode}
                      </span>
                    </div>
                    <p className="text-xs text-[var(--text-dim)]">
                      Played on {selectedCompletedMatch.date}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setSelectedCompletedMatch(null)}
                  className="w-8 h-8 rounded-full bg-[var(--bg-card)] border border-[var(--border-dim)] flex items-center justify-center text-[var(--text-mute)] hover:text-[var(--text)] transition cursor-pointer"
                  aria-label="Close match recap"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Match Winner & Score Banner */}
              <div className="surface rounded-2xl p-5 border border-[var(--gold)]/30 bg-[var(--gold)]/5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <span className="text-[10px] font-mono uppercase tracking-widest text-[var(--gold)] font-bold">
                    Match Outcome
                  </span>
                  <div className="text-xl font-space font-extrabold text-[var(--text)] flex items-center gap-2">
                    {selectedCompletedMatch.scoreA > selectedCompletedMatch.scoreB ? (
                      <>
                        <span className="w-3 h-3 rounded-full bg-[var(--terra)]" />
                        {selectedCompletedMatch.teamAName || "Team Alpha"} Victory!
                      </>
                    ) : selectedCompletedMatch.scoreB > selectedCompletedMatch.scoreA ? (
                      <>
                        <span className="w-3 h-3 rounded-full bg-[var(--olive)]" />
                        {selectedCompletedMatch.teamBName || "Team Omega"} Victory!
                      </>
                    ) : (
                      "Deadlock (Tie)!"
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-4 bg-[var(--bg-card)] px-4 py-2.5 rounded-2xl border border-[var(--border-dim)]">
                  <div className="text-right">
                    <p className="text-[10px] uppercase font-bold text-[var(--terra)] truncate max-w-[80px]">{selectedCompletedMatch.teamAName || "Alpha"}</p>
                    <p className="text-xl font-space font-extrabold text-[var(--terra)]">{selectedCompletedMatch.scoreA}</p>
                  </div>
                  <span className="text-sm font-bold text-[var(--text-mute)]">:</span>
                  <div>
                    <p className="text-[10px] uppercase font-bold text-[var(--olive)] truncate max-w-[80px]">{selectedCompletedMatch.teamBName || "Omega"}</p>
                    <p className="text-xl font-space font-extrabold text-[var(--olive)]">{selectedCompletedMatch.scoreB}</p>
                  </div>
                </div>
              </div>

              {/* 4-Stat Overview */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="surface rounded-2xl p-3.5 border border-[var(--border-dim)] space-y-1">
                  <div className="flex items-center gap-1.5 text-xs text-[var(--text-mute)] font-medium">
                    <Users className="w-3.5 h-3.5 text-[var(--olive)]" /> Total Players
                  </div>
                  <div className="text-base font-space font-extrabold text-[var(--text)] flex items-center gap-1.5">
                    {isLoadingMatchDetails ? (
                      <Loader2 className="w-4 h-4 animate-spin text-[var(--olive)]" />
                    ) : (
                      selectedCompletedMatch.totalParticipants || selectedCompletedMatch.participants?.length || 2
                    )}
                  </div>
                </div>

                <div className="surface rounded-2xl p-3.5 border border-[var(--border-dim)] space-y-1">
                  <div className="flex items-center gap-1.5 text-xs text-[var(--text-mute)] font-medium">
                    <Clock className="w-3.5 h-3.5 text-[var(--gold)]" /> Time Spent
                  </div>
                  <div className="text-base font-space font-extrabold text-[var(--text)] flex items-center gap-1.5">
                    {isLoadingMatchDetails ? (
                      <Loader2 className="w-4 h-4 animate-spin text-[var(--gold)]" />
                    ) : (
                      formatMatchDuration(getPlausibleDuration(selectedCompletedMatch.durationSeconds, selectedCompletedMatch))
                    )}
                  </div>
                </div>

                <div className="surface rounded-2xl p-3.5 border border-[var(--border-dim)] space-y-1">
                  <div className="flex items-center gap-1.5 text-xs text-[var(--text-mute)] font-medium">
                    <Target className="w-3.5 h-3.5 text-[var(--terra)]" /> Target Goal
                  </div>
                  <div className="text-base font-space font-extrabold text-[var(--text)]">
                    {selectedCompletedMatch.scoreGoal || 20} pts
                  </div>
                </div>

                <div className="surface rounded-2xl p-3.5 border border-[var(--border-dim)] space-y-1">
                  <div className="flex items-center gap-1.5 text-xs text-[var(--text-mute)] font-medium">
                    <Gamepad2 className="w-3.5 h-3.5 text-[var(--olive)]" /> Game Mode
                  </div>
                  <div className="text-base font-space font-extrabold text-[var(--text)] capitalize truncate">
                    {selectedCompletedMatch.gameMode || "Classic"}
                  </div>
                </div>
              </div>

              {/* The Articulate Board Track */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <h3 className="font-space font-bold text-sm text-[var(--text)] flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4 text-[var(--gold)]" />
                    Final Board Positions
                  </h3>
                  <span className="text-[11px] text-[var(--text-dim)]">
                    Step positions towards {selectedCompletedMatch.scoreGoal || 20} pts
                  </span>
                </div>

                <div className="p-2 sm:p-3 rounded-2xl bg-[var(--bg-card)] border border-[var(--border-dim)]">
                  <BoardMap
                    scoreA={selectedCompletedMatch.scoreA}
                    scoreB={selectedCompletedMatch.scoreB}
                    scoreGoal={selectedCompletedMatch.scoreGoal || 20}
                    colorA={selectedCompletedMatch.teamAColor || "#EF4444"}
                    colorB={selectedCompletedMatch.teamBColor || "#10B981"}
                    activeTeam={null}
                    gameMode={selectedCompletedMatch.gameMode || "classic"}
                  />
                </div>
              </div>

              {/* Participants Roster Breakdown */}
              {isLoadingMatchDetails ? (
                <div className="surface rounded-2xl p-6 border border-[var(--border-dim)] text-center space-y-2">
                  <Loader2 className="w-5 h-5 animate-spin text-[var(--olive)] mx-auto" />
                  <p className="text-xs font-space font-bold text-[var(--text-dim)]">
                    Retrieving player roster and match duration from server archive...
                  </p>
                </div>
              ) : selectedCompletedMatch.participants && selectedCompletedMatch.participants.length > 0 ? (
                <div className="space-y-3">
                  <h3 className="font-space font-bold text-sm text-[var(--text)] flex items-center gap-1.5">
                    <Users className="w-4 h-4 text-[var(--olive)]" />
                    Participating Players ({selectedCompletedMatch.participants.length})
                  </h3>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {/* Team Alpha Roster */}
                    <div className="surface rounded-2xl p-3.5 border border-[var(--terra)]/20 bg-[var(--terra)]/5 space-y-2">
                      <div className="flex items-center justify-between pb-1 border-b border-[var(--terra)]/20">
                        <span className="font-space font-extrabold text-xs text-[var(--terra)] flex items-center gap-1.5">
                          <span className="w-2 h-2 rounded-full bg-[var(--terra)]" />
                          {selectedCompletedMatch.teamAName || "Team Alpha"}
                        </span>
                        <span className="text-[10px] font-mono text-[var(--terra)] font-bold">
                          {selectedCompletedMatch.participants.filter((p) => p.team === "A").length} Players
                        </span>
                      </div>
                      <div className="space-y-1.5 max-h-32 overflow-y-auto">
                        {selectedCompletedMatch.participants
                          .filter((p) => p.team === "A")
                          .map((p) => (
                            <div key={p.id} className="flex items-center justify-between gap-2 text-xs py-0.5 border-b border-[var(--border-dim)]/40 last:border-0">
                              <span className="font-medium text-[var(--text)] truncate">{p.name}</span>
                              {p.isHost && (
                                <span className="text-[9px] font-bold px-1.5 py-0.2 rounded bg-[var(--terra)]/20 text-[var(--terra)] shrink-0">
                                  Host
                                </span>
                              )}
                            </div>
                          ))}
                        {selectedCompletedMatch.participants.filter((p) => p.team === "A").length === 0 && (
                          <p className="text-xs text-[var(--text-mute)] italic">No assigned players</p>
                        )}
                      </div>
                    </div>

                    {/* Team Omega Roster */}
                    <div className="surface rounded-2xl p-3.5 border border-[var(--olive)]/20 bg-[var(--olive)]/5 space-y-2">
                      <div className="flex items-center justify-between pb-1 border-b border-[var(--olive)]/20">
                        <span className="font-space font-extrabold text-xs text-[var(--olive)] flex items-center gap-1.5">
                          <span className="w-2 h-2 rounded-full bg-[var(--olive)]" />
                          {selectedCompletedMatch.teamBName || "Team Omega"}
                        </span>
                        <span className="text-[10px] font-mono text-[var(--olive)] font-bold">
                          {selectedCompletedMatch.participants.filter((p) => p.team === "B").length} Players
                        </span>
                      </div>
                      <div className="space-y-1.5 max-h-32 overflow-y-auto">
                        {selectedCompletedMatch.participants
                          .filter((p) => p.team === "B")
                          .map((p) => (
                            <div key={p.id} className="flex items-center justify-between gap-2 text-xs py-0.5 border-b border-[var(--border-dim)]/40 last:border-0">
                              <span className="font-medium text-[var(--text)] truncate">{p.name}</span>
                              {p.isHost && (
                                <span className="text-[9px] font-bold px-1.5 py-0.2 rounded bg-[var(--olive)]/20 text-[var(--olive)] shrink-0">
                                  Host
                                </span>
                              )}
                            </div>
                          ))}
                        {selectedCompletedMatch.participants.filter((p) => p.team === "B").length === 0 && (
                          <p className="text-xs text-[var(--text-mute)] italic">No assigned players</p>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              ) : null}

              {/* Modal Actions */}
              <div className="flex flex-col sm:flex-row items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => router.push(`/play/room/${selectedCompletedMatch.roomCode}`)}
                  className="w-full sm:flex-1 bg-[var(--terra)] text-white py-3 px-4 rounded-xl font-space font-bold text-xs shadow-sm hover:opacity-95 flex items-center justify-center gap-2 cursor-pointer transition"
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  Re-Open Match Room
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedCompletedMatch(null)}
                  className="w-full sm:w-auto px-6 py-3 rounded-xl border border-[var(--border-dim)] hover:bg-[var(--bg-card)] text-xs font-space font-bold text-[var(--text-dim)] cursor-pointer transition"
                >
                  Close Recap
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* How to Play Guide Modal */}
      <ArticulateGuideModal
        isOpen={showGuideModal}
        onClose={handleCloseGuide}
        onSkip={handleCloseGuide}
        isFirstTime={!hasSeenArticulateGuide && (!articulateHistory || articulateHistory.length === 0)}
        initialMode={playMode}
      />
    </div>
  );
}
