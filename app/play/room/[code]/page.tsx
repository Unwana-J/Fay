"use client";

import React, { useState, useEffect, useCallback, useMemo, useRef, use } from "react";
import { useAppStore } from "@/store/useAppStore";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";
import { ArticulateRoom, RoomPlayer, BuzzerSoundType, isRoomSnapshotFresh, calculateMatchPlayTime } from "@/lib/articulate-room";
import { playBuzzerSound, playSfx, warmUpAudio } from "@/lib/sound";
import RoomLobby from "./components/RoomLobby";
import SpectatorLounge from "./components/SpectatorLounge";
import RoomSpeakerView from "./components/RoomSpeakerView";
import RoomGuesserView from "./components/RoomGuesserView";
import RoomRoundEnd from "./components/RoomRoundEnd";
import RoomGameOver from "./components/RoomGameOver";
import PlayerIdentityModal from "./components/PlayerIdentityModal";
import RoundCountdownOverlay from "./components/RoundCountdownOverlay";
import RoomErrorBoundary from "./components/RoomErrorBoundary";
import LobbyQueueModal from "./components/LobbyQueueModal";
import { Loader2, ArrowLeft, AlertCircle, Sparkles, Moon, LogOut, CheckCircle2, Edit2, RotateCw, Users, Crown, X, AlertTriangle } from "lucide-react";
import { FeyLogo } from "@/components/ui/FeyLogo";
import { saveRecentArticulateRoom, removeRecentArticulateRoom } from "@/lib/articulate-recent";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";

interface FloatingReaction {
  id: string;
  emoji: string;
  x: number;
}

/**
 * Single source of truth for applying any inbound room snapshot (poll, action response, broadcast).
 * 1. Drops snapshots older than what we already hold (out-of-order network delivery).
 * 2. Within the same live turn, never lets a lagging snapshot rewind optimistic word progress.
 */
function mergeIncomingRoom(prev: ArticulateRoom | null, incoming: ArticulateRoom): ArticulateRoom {
  if (!prev) return incoming;
  if (!isRoomSnapshotFresh(prev, incoming)) return prev;

  // Merge deck windows so sparse arrays preserve known upcoming words during fast taps
  let mergedDeck = incoming.deck;
  if (prev.deck && incoming.deck) {
    const combined = [...prev.deck];
    incoming.deck.forEach((w, i) => {
      if (w) combined[i] = w;
    });
    mergedDeck = combined;
  }

  if (
    prev.status === "playing" &&
    incoming.status === "playing" &&
    prev.current_turn?.roundNumber === incoming.current_turn?.roundNumber &&
    (incoming.current_word_index || 0) < (prev.current_word_index || 0)
  ) {
    return {
      ...incoming,
      deck: mergedDeck || prev.deck,
      current_word_index: prev.current_word_index,
      round_words_scored:
        (incoming.round_words_scored?.length || 0) >= (prev.round_words_scored?.length || 0)
          ? incoming.round_words_scored
          : prev.round_words_scored,
      round_words_passed:
        (incoming.round_words_passed?.length || 0) >= (prev.round_words_passed?.length || 0)
          ? incoming.round_words_passed
          : prev.round_words_passed,
    };
  }
  return {
    ...incoming,
    deck: mergedDeck || incoming.deck,
  };
}

export default function ArticulateRoomPage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code: rawCode } = use(params);
  const roomCode = rawCode.toUpperCase().trim();

  const router = useRouter();
  const { profile, saveArticulateRoom, createAccount } = useAppStore();

  const [devicePlayerId, setDevicePlayerId] = useState<string>(() => {
    if (profile?.id) return profile.id;
    if (typeof window !== "undefined") {
      const saved = localStorage.getItem("fey_device_player_id");
      if (saved) return saved;
      const gen = "guest-" + Math.random().toString(36).slice(2, 9);
      localStorage.setItem("fey_device_player_id", gen);
      return gen;
    }
    return "guest-" + Math.random().toString(36).slice(2, 9);
  });

  const [savedLocalName, setSavedLocalName] = useState<string>(() => {
    if (typeof window !== "undefined") {
      const saved = localStorage.getItem("fey_player_name");
      if (saved === "Scholar" || saved === "Learner" || saved?.startsWith("Scholar (")) {
        localStorage.removeItem("fey_player_name");
        return "";
      }
      return saved || "";
    }
    return "";
  });

  const [previousPlayerId, setPreviousPlayerId] = useState<string | null>(null);

  useEffect(() => {
    if (profile?.id && profile.id !== devicePlayerId) {
      if (devicePlayerId && !devicePlayerId.startsWith(profile.id)) {
        setPreviousPlayerId(devicePlayerId);
      }
      setDevicePlayerId(profile.id);
      if (typeof window !== "undefined") {
        localStorage.setItem("fey_device_player_id", profile.id);
      }
    }
  }, [profile?.id, devicePlayerId]);

  const cleanProfileUsername =
    profile?.username && profile.username !== "Scholar" && profile.username !== "Learner"
      ? profile.username
      : "";
  const cleanSavedLocalName =
    savedLocalName && savedLocalName !== "Scholar" && savedLocalName !== "Learner"
      ? savedLocalName
      : "";

  const myPlayerId = profile?.id || devicePlayerId;
  const myPlayerName = cleanProfileUsername || cleanSavedLocalName || "Player";
  const myAvatar = profile?.avatar || "/avatars/avatar-scholar.svg";

  const [room, setRoom] = useState<ArticulateRoom | null>(null);
  const roomVersionRef = useRef<number | undefined>(undefined);
  useEffect(() => {
    roomVersionRef.current = room?.version;
  }, [room?.version]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isSpectator, setIsSpectator] = useState(false);
  const [presencePlayers, setPresencePlayers] = useState<RoomPlayer[]>([]);
  const [secondsRemaining, setSecondsRemaining] = useState(30);
  const [countdownRemaining, setCountdownRemaining] = useState<number | null>(null);
  const [reactions, setReactions] = useState<FloatingReaction[]>([]);
  const [showIdentityModal, setShowIdentityModal] = useState(false);
  const [identityModalMode, setIdentityModalMode] = useState<"join" | "edit">("join");
  const [hasJoinedRoom, setHasJoinedRoom] = useState(false);
  const [showLeaveConfirmModal, setShowLeaveConfirmModal] = useState(false);
  const [selectedSuccessorId, setSelectedSuccessorId] = useState<string>("");
  const [isLeaving, setIsLeaving] = useState(false);
  const [hostNotification, setHostNotification] = useState<string | null>(null);
  const prevHostIdRef = useRef<string | null>(null);
  const [showLobbyQueueModal, setShowLobbyQueueModal] = useState(false);
  const [isStartingRound, setIsStartingRound] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [simPlayerId, setSimPlayerId] = useState<string | null>(null);
  const [isLocalDev, setIsLocalDev] = useState(false);
  useEffect(() => {
    if (
      typeof window !== "undefined" &&
      (window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1")
    ) {
      setIsLocalDev(true);
    }
  }, []);
  const [knownNames, setKnownNames] = useState<Record<string, { name: string; avatar: string }>>(() => {
    if (typeof window !== "undefined") {
      try {
        const saved = localStorage.getItem(`fey_articulate_names_${roomCode}`);
        if (saved) return JSON.parse(saved);
      } catch {}
    }
    return {};
  });

  const channelRef = useRef<any>(null);
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const hasJoinedRef = useRef(false);
  const hasDispatchedEndRoundRef = useRef<number | null>(null);
  const endRoundAttemptRef = useRef<{ round: number; at: number }>({ round: -1, at: 0 });
  const hasBuzzedTurnRef = useRef<string | null>(null);
  const dismissedCountdownsRef = useRef<Set<string>>(new Set());
  const [isRealtimeConnected, setIsRealtimeConnected] = useState(false);
  const serverOffsetRef = useRef<number>(0);
  const clockSamplesRef = useRef<{ offset: number; rtt: number }[]>([]);

  // NTP-style clock sync: keep the last N samples and trust the one with the lowest round-trip time.
  // Slow responses carry up to RTT/2 of error, so averaging them in (the old approach) drifted timers apart.
  const recordServerTimeOffset = useCallback((serverTime: number | undefined, reqStart: number, reqEnd: number) => {
    if (typeof serverTime !== "number" || isNaN(serverTime)) return;
    const rtt = Math.max(0, reqEnd - reqStart);
    const offset = Math.round(serverTime - (reqStart + reqEnd) / 2);
    const samples = clockSamplesRef.current;
    samples.push({ offset, rtt });
    if (samples.length > 10) samples.shift();
    let best = samples[0];
    for (const s of samples) {
      if (s.rtt < best.rtt) best = s;
    }
    serverOffsetRef.current = best.offset;
  }, []);

  // Pre-warm audio engine on page mount to eliminate cold-start hardware latency
  useEffect(() => {
    warmUpAudio();
  }, []);

  // Track room host transitions and display announcement
  useEffect(() => {
    if (!room?.host_id) return;
    if (prevHostIdRef.current && prevHostIdRef.current !== room.host_id) {
      if (room.host_id === myPlayerId) {
        setHostNotification("👑 You are now the Host! You have control of game rounds and settings.");
      } else {
        const newHostName = room.player_details?.[room.host_id]?.name || room.host_name || "A scholar";
        setHostNotification(`👑 Host privilege was transferred to ${newHostName}.`);
      }
      const t = setTimeout(() => setHostNotification(null), 5000);
      return () => clearTimeout(t);
    }
    prevHostIdRef.current = room.host_id;
  }, [room?.host_id, myPlayerId, room?.player_details, room?.host_name]);

  // Synchronize known player names to persistent local cache
  useEffect(() => {
    const updates: Record<string, { name: string; avatar: string }> = {};
    let changed = false;

    if (room?.player_details) {
      Object.entries(room.player_details).forEach(([id, detail]) => {
        if (detail?.name && detail.name !== "Scholar" && detail.name !== "Learner") {
          if (!knownNames[id] || knownNames[id].name !== detail.name) {
            updates[id] = { name: detail.name, avatar: detail.avatar || "/avatars/avatar-scholar.svg" };
            changed = true;
          }
        }
      });
    }

    presencePlayers.forEach((p) => {
      if (p.id && p.name && p.name !== "Scholar" && p.name !== "Learner") {
        if (!knownNames[p.id] || knownNames[p.id].name !== p.name) {
          updates[p.id] = { name: p.name, avatar: p.avatar || "/avatars/avatar-scholar.svg" };
          changed = true;
        }
      }
    });

    if (changed) {
      setKnownNames((prev) => {
        const next = { ...prev, ...updates };
        if (typeof window !== "undefined") {
          try {
            localStorage.setItem(`fey_articulate_names_${roomCode}`, JSON.stringify(next));
          } catch {}
        }
        return next;
      });
    }
  }, [presencePlayers, room?.player_details, roomCode, knownNames]);

  // 1. Fetch Room State (Safe from transient serverless 404s)
  const fetchRoomState = useCallback(async (isInitial = false) => {
    try {
      const reqStart = Date.now();
      const currentVer = roomVersionRef.current;
      const vQuery = !isInitial && typeof currentVer === "number" && currentVer > 0 ? `&v=${currentVer}` : "";
      const res = await fetch(`/api/articulate/room?code=${roomCode}${vQuery}`, {
        cache: "no-store",
        signal: AbortSignal.timeout(8000),
      });
      const reqEnd = Date.now();
      if (!res.ok) {
        // ONLY trigger fatal full-page error on initial load if room has never been loaded
        if (isInitial && res.status === 404) {
          setError("Room not found. Check the code and try again.");
        }
        return null;
      }
      const data = await res.json();
      if (typeof data.serverTime === "number") {
        recordServerTimeOffset(data.serverTime, reqStart, reqEnd);
      }
      if (data.unchanged) {
        return null;
      }
      if (data.room) {
        roomVersionRef.current = data.room.version;
        setRoom((prev) => mergeIncomingRoom(prev, data.room));
        setError(null);
        return data.room as ArticulateRoom;
      }
      return null;
    } catch (err) {
      console.warn("Background room sync notice:", err);
      return null;
    } finally {
      if (isInitial) {
        setLoading(false);
      }
    }
  }, [recordServerTimeOffset, roomCode]);

  // 2. Dispatch Server Action
  const dispatchAction = useCallback(
    async (actionPayload: Record<string, any>) => {
      try {
        const reqStart = Date.now();
        const res = await fetch(`/api/articulate/room/${roomCode}/action`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(actionPayload),
          signal: AbortSignal.timeout(10000),
        });
        const reqEnd = Date.now();
        const data = await res.json();
        if (typeof data.serverTime === "number") {
          recordServerTimeOffset(data.serverTime, reqStart, reqEnd);
        }
        if (data.room) {
          setRoom((prev) => mergeIncomingRoom(prev, data.room));
          if (typeof data.isSpectator === "boolean") {
            setIsSpectator(data.isSpectator);
          }
          // Broadcast action to peers via Supabase (skip no-op responses to ignored stale/early actions)
          if (channelRef.current && !data.ignored) {
            channelRef.current.send({
              type: "broadcast",
              event: "room_action",
              payload: { action: actionPayload.action, room: data.room },
            });
          }
          return data.room;
        }
      } catch (err) {
        console.error("Action error:", err);
      }
    },
    [recordServerTimeOffset, roomCode]
  );

  const storedUsername = (cleanProfileUsername || cleanSavedLocalName)?.trim();
  const effectivePlayerName =
    storedUsername
      ? storedUsername
      : room?.player_details?.[myPlayerId]?.name &&
        room.player_details[myPlayerId].name !== "Scholar" &&
        room.player_details[myPlayerId].name !== "Learner" &&
        !room.player_details[myPlayerId].name.startsWith("Scholar (")
      ? room.player_details[myPlayerId].name
      : cleanSavedLocalName || "Player";

  // 3. Initial Mount & Join
  useEffect(() => {
    let mounted = true;

    async function init() {
      if (hasJoinedRef.current) return;
      hasJoinedRef.current = true;

      const fetched = await fetchRoomState(true);
      if (!fetched || !mounted) return;

      // Check if user was kicked from room
      if (
        fetched.kicked_players?.includes(myPlayerId) ||
        (previousPlayerId && fetched.kicked_players?.includes(previousPlayerId))
      ) {
        setError("You were removed from this room by the host.");
        return;
      }

      const inA = fetched.teams.teamA.playerIds.includes(myPlayerId);
      const inB = fetched.teams.teamB.playerIds.includes(myPlayerId);
      const inSpectators = fetched.spectators.includes(myPlayerId);
      const alreadyInRoom = inA || inB || inSpectators;

      const hasKnownName = Boolean(
        storedUsername &&
        storedUsername !== "Scholar" &&
        storedUsername !== "Learner"
      );

      const serverName = fetched.player_details?.[myPlayerId]?.name;
      const hasServerName = Boolean(
        serverName &&
        serverName !== "Scholar" &&
        serverName !== "Learner"
      );

      if (alreadyInRoom && (hasKnownName || hasServerName)) {
        // Player is already registered in this active room: reconnect silently
        const nameToUse = hasServerName ? serverName! : storedUsername;

        const res = await fetch(`/api/articulate/room/${roomCode}/action`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "join",
            playerId: myPlayerId,
            previousPlayerId: previousPlayerId || undefined,
            playerName: nameToUse,
            avatar: myAvatar,
          }),
        });

        const joinData = await res.json();
        if (mounted) {
          if (!res.ok || joinData.error) {
            if (res.status === 403) {
              setError(joinData.error || "You were removed from this room by the host.");
              return;
            }
            setIdentityModalMode("join");
            setShowIdentityModal(true);
            return;
          }
          if (joinData.room) {
            setRoom(joinData.room);
            setIsSpectator(Boolean(joinData.isSpectator));
            setHasJoinedRoom(true);
          }
        }
      } else if (profile?.hasClaimedAccount && hasKnownName) {
        // Verified cloud account scholar: auto-join with verified credentials
        const res = await fetch(`/api/articulate/room/${roomCode}/action`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "join",
            playerId: myPlayerId,
            previousPlayerId: previousPlayerId || undefined,
            playerName: storedUsername,
            avatar: myAvatar,
          }),
        });

        const joinData = await res.json();
        if (mounted) {
          if (!res.ok || joinData.error) {
            if (res.status === 403) {
              setError(joinData.error || "You were removed from this room by the host.");
              return;
            }
            setIdentityModalMode("join");
            setShowIdentityModal(true);
            return;
          }
          if (joinData.room) {
            setRoom(joinData.room);
            setIsSpectator(Boolean(joinData.isSpectator));
            setHasJoinedRoom(true);
          }
        }
      } else {
        // Guest player opening match link (with or without past username): show Name & Team Confirmation Gate
        setIdentityModalMode("join");
        setShowIdentityModal(true);
      }
    }

    init();

    return () => {
      mounted = false;
    };
  }, [fetchRoomState, myAvatar, myPlayerId, previousPlayerId, roomCode, storedUsername]);

  // Handle Save / Rename Identity
  const handleSaveIdentity = async (
    chosenName: string,
    chosenAvatar: string,
    preferredTeam?: "A" | "B"
  ) => {
    if (typeof window !== "undefined") {
      localStorage.setItem("fey_player_name", chosenName);
      localStorage.setItem("fey_player_avatar", chosenAvatar);
      localStorage.setItem("fey_device_player_id", myPlayerId);
    }
    setSavedLocalName(chosenName);

    createAccount({
      username: chosenName,
      avatar: chosenAvatar,
      bio: profile?.bio || "Building knowledge one topic at a time.",
      interests: [],
    });

    if (identityModalMode === "join") {
      const res = await fetch(`/api/articulate/room/${roomCode}/action`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "join",
          playerId: myPlayerId,
          previousPlayerId: previousPlayerId || undefined,
          playerName: chosenName,
          avatar: chosenAvatar,
          preferredTeam,
        }),
      });
      const joinData = await res.json();
      if (!res.ok || joinData.error) {
        alert(joinData.error || "Could not join match with this name. Please choose another.");
        return;
      }
      if (joinData.room) {
        setRoom(joinData.room);
        setIsSpectator(Boolean(joinData.isSpectator));
        setHasJoinedRoom(true);
      }
      setShowIdentityModal(false);

      if (channelRef.current) {
        channelRef.current.send({
          type: "broadcast",
          event: "room_action",
          payload: { action: "join", room: joinData.room },
        });
        channelRef.current.track({
          id: myPlayerId,
          name: chosenName,
          avatar: chosenAvatar,
          isHost: joinData.room?.host_id === myPlayerId,
          joinedAt: Date.now(),
        });
      }
    } else {
      const res = await fetch(`/api/articulate/room/${roomCode}/action`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "rename_player",
          playerId: myPlayerId,
          newName: chosenName,
          avatar: chosenAvatar,
        }),
      });
      const renameData = await res.json();
      if (!res.ok || renameData.error) {
        alert(renameData.error || "Could not change name");
        return;
      }
      if (renameData.room) {
        setRoom(renameData.room);
        if (channelRef.current) {
          channelRef.current.send({
            type: "broadcast",
            event: "room_action",
            payload: { action: "rename_player", room: renameData.room },
          });
        }
      }
      setShowIdentityModal(false);

      if (channelRef.current) {
        channelRef.current.track({
          id: myPlayerId,
          name: chosenName,
          avatar: chosenAvatar,
          isHost: room?.host_id === myPlayerId,
          joinedAt: Date.now(),
        });
      }
    }
  };

  // Sync Room to Persistent Local History so unfinished games can be resumed (only on phase transitions)
  useEffect(() => {
    if (!room || room.status === "playing") return;
    const myTeam = (room.teams?.teamA?.playerIds || []).includes(myPlayerId)
      ? "A"
      : (room.teams?.teamB?.playerIds || []).includes(myPlayerId)
      ? "B"
      : (room.teams?.teamC?.playerIds || []).includes(myPlayerId)
      ? "C"
      : (room.teams?.teamD?.playerIds || []).includes(myPlayerId)
      ? "D"
      : null;

    const allParticipantIds = Array.from(
      new Set([
        ...(room.teams?.teamA?.playerIds || []),
        ...(room.teams?.teamB?.playerIds || []),
        ...(room.teams?.teamC?.playerIds || []),
        ...(room.teams?.teamD?.playerIds || []),
        ...(room.spectators || []),
        ...Object.keys(room.player_details || {}),
      ])
    );

    const participantsList = allParticipantIds.map((pId) => {
      const detail = room.player_details?.[pId];
      const team = (room.teams?.teamA?.playerIds || []).includes(pId)
        ? ("A" as const)
        : (room.teams?.teamB?.playerIds || []).includes(pId)
        ? ("B" as const)
        : (room.teams?.teamC?.playerIds || []).includes(pId)
        ? ("C" as const)
        : (room.teams?.teamD?.playerIds || []).includes(pId)
        ? ("D" as const)
        : null;
      return {
        id: pId,
        name:
          detail?.name && detail.name !== "Scholar" && detail.name !== "Learner" && !detail.name.startsWith("Scholar (")
            ? detail.name
            : pId === room.host_id && room.host_name && room.host_name !== "Scholar" && room.host_name !== "Scholar Host"
            ? room.host_name
            : `Player (${pId.replace(/^guest-/, "").slice(0, 5)})`,
        avatar: detail?.avatar || "/avatars/avatar-scholar.svg",
        team,
        isHost: pId === room.host_id,
      };
    });

    const playTime = calculateMatchPlayTime(room);
    const durationSeconds = playTime.seconds;

    saveArticulateRoom({
      id: room.room_code,
      roomCode: room.room_code,
      roomName: room.room_name,
      hostName: room.host_name,
      myTeam,
      status: room.status,
      scoreA: room.teams?.teamA?.score ?? 0,
      scoreB: room.teams?.teamB?.score ?? 0,
      scoreC: room.teams?.teamC?.score,
      scoreD: room.teams?.teamD?.score,
      teamCount: room.settings?.teamCount || (room.teams?.teamD ? 4 : room.teams?.teamC ? 3 : 2),
      scoreGoal: room.settings?.scoreGoal || 20,
      roundNumber: room.current_turn?.roundNumber || 1,
      date: new Date().toLocaleDateString("en-US", { month: "short", day: "numeric" }),
      timestamp: Date.now(),
      durationSeconds,
      totalParticipants: participantsList.length,
      participants: participantsList,
      teamAName: room.teams?.teamA?.name || "Team Alpha",
      teamBName: room.teams?.teamB?.name || "Team Omega",
      teamCName: room.teams?.teamC?.name,
      teamDName: room.teams?.teamD?.name,
      teamAColor: room.teams?.teamA?.color || "#EF4444",
      teamBColor: room.teams?.teamB?.color || "#3B82F6",
      teamCColor: room.teams?.teamC?.color,
      teamDColor: room.teams?.teamD?.color,
      gameMode: room.settings?.gameMode || "classic",
    });
  }, [
    myPlayerId,
    room,
    saveArticulateRoom,
  ]);

  // Live refs so the realtime channel never needs to be torn down when these change
  const roomRef = useRef<ArticulateRoom | null>(null);
  const identityRef = useRef({ name: effectivePlayerName, avatar: myAvatar, isHost: false });
  useEffect(() => {
    roomRef.current = room;
  }, [room]);
  useEffect(() => {
    identityRef.current = {
      name: effectivePlayerName,
      avatar: myAvatar,
      isHost: room?.host_id === myPlayerId,
    };
  }, [effectivePlayerName, myAvatar, myPlayerId, room?.host_id]);

  // 4. Supabase Realtime Channel (Presence + Broadcast) — created once per room/player
  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) return;

    const channel = supabase.channel(`articulate:${roomCode}`, {
      config: {
        presence: { key: myPlayerId },
        broadcast: { ack: false, self: false },
      },
    });

    channelRef.current = channel;

    channel
      .on("presence", { event: "sync" }, () => {
        const state = channel.presenceState();
        const players: RoomPlayer[] = [];
        Object.keys(state).forEach((key) => {
          const list = state[key] as any[];
          if (list && list[0]) {
            players.push({
              id: list[0].id || key,
              name: list[0].name && list[0].name !== "Scholar" ? list[0].name : "Player",
              avatar: list[0].avatar || "/avatars/avatar-scholar.svg",
              team: list[0].team || null,
              isHost: Boolean(list[0].isHost),
              joinedAt: list[0].joinedAt || Date.now(),
            });
          }
        });
        setPresencePlayers(players);
      })
      .on("broadcast", { event: "room_action" }, (event) => {
        if (
          event.payload?.kickedPlayerId === myPlayerId ||
          (event.payload?.room?.kicked_players && event.payload.room.kicked_players.includes(myPlayerId))
        ) {
          alert("You have been removed from the room by the host.");
          router.push("/play");
          return;
        }

        if (event.payload?.room) {
          const incomingRoom = event.payload.room as ArticulateRoom;
          // Ignore delayed broadcasts entirely (no state change, no stale buzzer)
          if (!isRoomSnapshotFresh(roomRef.current, incomingRoom)) return;

          setRoom((prev) => mergeIncomingRoom(prev, incomingRoom));
          // If room transitioned to round_end or lobby, update spectator state and ensure buzzer has sounded
          if (incomingRoom.status === "round_end" || incomingRoom.status === "lobby") {
            setIsSpectator(false);
          }
          if (incomingRoom.status === "round_end") {
            const canonicalKey = `r${incomingRoom.current_turn?.roundNumber || "round"}_${incomingRoom.current_turn?.speakerId || "turn"}`;
            if (hasBuzzedTurnRef.current !== canonicalKey) {
              hasBuzzedTurnRef.current = canonicalKey;
              playBuzzerSound(incomingRoom?.settings?.buzzerSound || "classic");
            }
          }
        } else {
          fetchRoomState();
        }
      })
      .on("broadcast", { event: "instant_buzzer" }, (event) => {
        const canonicalKey = event.payload?.turnKey;
        const sound = event.payload?.buzzerSound || roomRef.current?.settings?.buzzerSound || "classic";
        const live = roomRef.current?.current_turn;
        const liveKey = live ? `r${live.roundNumber}_${live.speakerId}` : null;
        // Only buzz for the turn we're actually showing
        if (canonicalKey && canonicalKey === liveKey && hasBuzzedTurnRef.current !== canonicalKey) {
          hasBuzzedTurnRef.current = canonicalKey;
          playBuzzerSound(sound);
        }
      })
      .on("broadcast", { event: "reaction" }, (event) => {
        const emoji = event.payload?.emoji;
        if (emoji) {
          const newReaction: FloatingReaction = {
            id: Math.random().toString(36).slice(2),
            emoji,
            x: 20 + Math.random() * 60, // random percentage across screen width
          };
          setReactions((prev) => [...prev.slice(-12), newReaction]);
        }
      })
      .subscribe(async (status) => {
        if (status === "SUBSCRIBED") {
          setIsRealtimeConnected(true);
          // Catch up on anything missed while (re)connecting
          fetchRoomState();
          await channel.track({
            id: myPlayerId,
            name: identityRef.current.name,
            avatar: identityRef.current.avatar,
            isHost: identityRef.current.isHost,
            joinedAt: Date.now(),
          });
        } else if (status === "CLOSED" || status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
          setIsRealtimeConnected(false);
        }
      });

    return () => {
      channel.unsubscribe();
      channelRef.current = null;
      setIsRealtimeConnected(false);
    };
  }, [fetchRoomState, myPlayerId, roomCode, router]);

  // Re-announce presence when identity changes, without reconnecting the socket
  useEffect(() => {
    if (!isRealtimeConnected || !channelRef.current) return;
    channelRef.current.track({
      id: myPlayerId,
      name: effectivePlayerName,
      avatar: myAvatar,
      isHost: room?.host_id === myPlayerId,
      joinedAt: Date.now(),
    });
  }, [effectivePlayerName, isRealtimeConnected, myAvatar, myPlayerId, room?.host_id]);

  // 5. Adaptive Polling Fallback
  // Broadcasts are fire-and-forget, so during live play or active wheel spins we poll faster even when connected.
  const isLivePlay = room?.status === "playing";
  const hasActiveWheel = Boolean(
    room?.status === "round_end" &&
      room?.wheel_state &&
      (room.wheel_state.status === "ready" || room.wheel_state.status === "choosing")
  );
  useEffect(() => {
    const pollInterval = hasActiveWheel
      ? 1500
      : !isRealtimeConnected
      ? 2500
      : isLivePlay
      ? 10000
      : 4000;
    const interval = setInterval(() => {
      if (typeof document !== "undefined" && document.visibilityState === "hidden") return;
      fetchRoomState();
    }, pollInterval);

    return () => clearInterval(interval);
  }, [fetchRoomState, isRealtimeConnected, isLivePlay, hasActiveWheel]);

  // Instant resync when a phone wakes / tab regains focus / network returns
  useEffect(() => {
    const resync = () => {
      if (document.visibilityState === "visible") fetchRoomState();
    };
    document.addEventListener("visibilitychange", resync);
    window.addEventListener("online", resync);
    window.addEventListener("focus", resync);
    return () => {
      document.removeEventListener("visibilitychange", resync);
      window.removeEventListener("online", resync);
      window.removeEventListener("focus", resync);
    };
  }, [fetchRoomState]);

  const currentTurnStartedAt = room?.current_turn?.startedAt;
  const currentTurnRound = room?.current_turn?.roundNumber;
  const currentRoomStatus = room?.status;
  const currentDuration = room?.current_turn?.durationSeconds || room?.settings?.timerSeconds || 30;
  const currentCountdownEndsAt = room?.current_turn?.countdownEndsAt || currentTurnStartedAt || 0;
  const currentTurnEndsAt =
    room?.current_turn?.turnEndsAt ||
    (currentCountdownEndsAt ? currentCountdownEndsAt + currentDuration * 1000 : 0);
  const currentSpeakerId = room?.current_turn?.speakerId;
  const currentHostId = room?.host_id;

  // 6. Resilient Synchronized Absolute-Target Timer (Millisecond-accurate across all players)
  const activeTurnRound = room?.current_turn?.roundNumber || 0;
  const activeTurnTeam = room?.current_turn?.activeTeam || "A";
  const activeTurnSpeaker = room?.current_turn?.speakerId || "";
  const activeTurnKey =
    room?.status === "playing" && activeTurnRound > 0
      ? `${roomCode}_r${activeTurnRound}_${activeTurnTeam}_${activeTurnSpeaker}`
      : null;

  useEffect(() => {
    if (currentRoomStatus !== "playing" || !activeTurnKey || !currentCountdownEndsAt) {
      setCountdownRemaining(null);
      return;
    }

    const duration = currentDuration;
    const canonicalTurnKey = `r${activeTurnRound}_${activeTurnSpeaker}`;

    const updateTimer = () => {
      const syncedNow = Date.now() + (serverOffsetRef.current || 0);

      // If countdown was dismissed manually by user for this turn
      if (dismissedCountdownsRef.current.has(activeTurnKey) && syncedNow < currentCountdownEndsAt) {
        setCountdownRemaining(null);
        setSecondsRemaining(duration);
        return;
      }

      // Phase 1: Pre-round 3-second countdown (syncedNow < currentCountdownEndsAt - 500)
      if (syncedNow < currentCountdownEndsAt - 500) {
        warmUpAudio();
        const msUntilGo = currentCountdownEndsAt - 500 - syncedNow;
        const count = Math.max(1, Math.min(3, Math.ceil(msUntilGo / 1000)));
        setCountdownRemaining(count);
        setSecondsRemaining(duration);
        return;
      }

      // Phase 2: Flash "GO!" for 500ms before active round begins (currentCountdownEndsAt - 500 to currentCountdownEndsAt)
      if (syncedNow < currentCountdownEndsAt) {
        setCountdownRemaining(0); // 0 triggers the "GO!" animation overlay
        setSecondsRemaining(duration);
        return;
      }

      // Phase 3: Active Round (syncedNow >= currentCountdownEndsAt)
      setCountdownRemaining(null);
      const msRemaining = currentTurnEndsAt - syncedNow;
      const secRemaining = Math.max(0, Math.ceil(msRemaining / 1000));
      setSecondsRemaining(secRemaining);

      // Phase 4: Time's Up (Buzzer synchronized across all devices at exact same millisecond)
      if (msRemaining <= 0) {
        if (hasBuzzedTurnRef.current !== canonicalTurnKey) {
          hasBuzzedTurnRef.current = canonicalTurnKey;
          playBuzzerSound(room?.settings?.buzzerSound || "classic");
          if (channelRef.current) {
            channelRef.current.send({
              type: "broadcast",
              event: "instant_buzzer",
              payload: { turnKey: canonicalTurnKey, buzzerSound: room?.settings?.buzzerSound || "classic" },
            });
          }
        }

        // Self-healing end-of-turn: keep nudging the server until the round actually closes.
        // Speaker/host fire immediately; every other player joins in after a 3s grace period so a
        // sleeping or offline speaker phone can never leave the whole room frozen on 0s.
        const overdueMs = -msRemaining;
        const isSpeakerOrHost =
          myPlayerId === currentSpeakerId || myPlayerId === currentHostId;
        const eligible = isSpeakerOrHost || overdueMs >= 3000;
        const nowMs = Date.now();
        const lastAttempt = endRoundAttemptRef.current;
        const isNewTurn = lastAttempt.round !== activeTurnRound;
        if (eligible && (isNewTurn || nowMs - lastAttempt.at >= 2500)) {
          endRoundAttemptRef.current = { round: activeTurnRound, at: nowMs };
          hasDispatchedEndRoundRef.current = activeTurnRound;
          dispatchAction({
            action: "end_round",
            speakerId: myPlayerId,
            roundNumber: activeTurnRound,
            auto: true,
          }).then((updated) => {
            // If the action failed or was ignored, a fresh poll guarantees we converge on server truth
            if (!updated || updated.status === "playing") fetchRoomState();
          });
        }
      }
    };

    updateTimer();
    const timer = setInterval(updateTimer, 100);

    return () => {
      clearInterval(timer);
    };
  }, [
    currentRoomStatus,
    activeTurnKey,
    activeTurnRound,
    activeTurnSpeaker,
    currentDuration,
    currentCountdownEndsAt,
    currentTurnEndsAt,
    currentSpeakerId,
    currentHostId,
    dispatchAction,
    fetchRoomState,
    myPlayerId,
    room?.settings?.buzzerSound,
  ]);

  // Fallback: whenever room transitions to round_end, guarantee immediate buzzer playback
  useEffect(() => {
    if (room?.status === "round_end") {
      const canonicalKey = `r${room.current_turn?.roundNumber || 0}_${room.current_turn?.speakerId || "speaker"}`;
      if (hasBuzzedTurnRef.current !== canonicalKey) {
        hasBuzzedTurnRef.current = canonicalKey;
        playBuzzerSound(room.settings?.buzzerSound || "classic");
      }
    }
  }, [room?.status, room?.current_turn?.roundNumber, room?.current_turn?.speakerId, room?.settings?.buzzerSound]);

  // Remove old floating reactions after animation
  useEffect(() => {
    if (reactions.length === 0) return;
    const timer = setTimeout(() => {
      setReactions((prev) => prev.slice(1));
    }, 2500);
    return () => clearTimeout(timer);
  }, [reactions]);

  // Handlers
  const handleStartRound = async (speakerId?: any) => {
    warmUpAudio();
    const validSpeakerId = typeof speakerId === "string" ? speakerId : undefined;
    if (isStartingRound) return;
    setIsStartingRound(true);
    try {
      await dispatchAction({
        action: "start_round",
        hostId: myPlayerId,
        speakerId: validSpeakerId,
        knownNames,
      });
    } finally {
      setTimeout(() => setIsStartingRound(false), 1500);
    }
  };

  const handleScoreWord = () => {
    playSfx("correct", { combo: (room?.round_words_scored?.length || 0) + 1 });
    const curRound = room?.current_turn?.roundNumber;
    if (room) {
      const currentWord = room.deck?.[room.current_word_index];
      if (currentWord) {
        setRoom((prev) => {
          if (!prev) return prev;
          return {
            ...prev,
            current_word_index: prev.current_word_index + 1,
            round_words_scored: [
              ...(prev.round_words_scored || []),
              { ...currentWord, disputeStatus: "none" },
            ],
          };
        });
      }
    }

    dispatchAction({
      action: "score_word",
      speakerId: room?.current_turn?.speakerId || myPlayerId,
      roundNumber: curRound,
    });
  };

  const handlePassWord = () => {
    playSfx("pass");
    const curRound = room?.current_turn?.roundNumber;
    if (room) {
      const currentWord = room.deck?.[room.current_word_index];
      if (currentWord) {
        setRoom((prev) => {
          if (!prev) return prev;
          return {
            ...prev,
            current_word_index: prev.current_word_index + 1,
            round_words_passed: [
              ...(prev.round_words_passed || []),
              { ...currentWord, claimStatus: "none" },
            ],
          };
        });
      }
    }

    dispatchAction({
      action: "pass_word",
      speakerId: room?.current_turn?.speakerId || myPlayerId,
      roundNumber: curRound,
    });
  };

  const handleEndRound = () => {
    const curRound = room?.current_turn?.roundNumber;
    const canonicalKey = `r${curRound || 0}_${room?.current_turn?.speakerId || myPlayerId}`;
    hasBuzzedTurnRef.current = canonicalKey;
    playBuzzerSound(room?.settings?.buzzerSound || "classic");
    if (channelRef.current) {
      channelRef.current.send({
        type: "broadcast",
        event: "instant_buzzer",
        payload: { turnKey: canonicalKey, buzzerSound: room?.settings?.buzzerSound || "classic" },
      });
    }
    dispatchAction({
      action: "end_round",
      speakerId: room?.current_turn?.speakerId || myPlayerId,
      roundNumber: curRound,
      manualEnd: true,
    });
  };

  const handleSwitchTeam = (targetTeam: "A" | "B" | "C" | "D") => {
    dispatchAction({
      action: "switch_team",
      playerId: myPlayerId,
      targetTeam,
    });
  };

  const handleResetGame = () => {
    dispatchAction({
      action: "reset_game",
      hostId: myPlayerId,
    });
  };

  const handleShuffleTeams = () => {
    dispatchAction({
      action: "shuffle_teams",
      hostId: myPlayerId,
    });
  };

  const handleUpdateSettings = (newSettings: { timerSeconds?: number; scoreGoal?: number; buzzerSound?: BuzzerSoundType }) => {
    dispatchAction({
      action: "update_settings",
      hostId: myPlayerId,
      settings: newSettings,
    });
  };

  const handleSendReaction = (emoji: string) => {
    // Add locally
    const newReaction: FloatingReaction = {
      id: Math.random().toString(36).slice(2),
      emoji,
      x: 20 + Math.random() * 60,
    };
    setReactions((prev) => [...prev.slice(-12), newReaction]);

    // Broadcast to peers
    if (channelRef.current) {
      channelRef.current.send({
        type: "broadcast",
        event: "reaction",
        payload: { emoji },
      });
    }
  };

  const handleDisputeWord = (wordIndex: number) => {
    dispatchAction({
      action: "dispute_word",
      wordIndex,
      opponentId: myPlayerId,
      opponentName: effectivePlayerName,
    });
  };

  const handleResolveDispute = (wordIndex: number, resolution: "concede" | "reject") => {
    dispatchAction({
      action: "resolve_dispute",
      wordIndex,
      resolverId: myPlayerId,
      resolverName: effectivePlayerName,
      resolution,
    });
  };

  const handleClaimPassedWord = (wordIndex: number) => {
    dispatchAction({
      action: "claim_passed_word",
      wordIndex,
      claimantId: myPlayerId,
      claimantName: effectivePlayerName,
    });
  };

  const handleResolvePassedClaim = (wordIndex: number, resolution: "award" | "reject") => {
    dispatchAction({
      action: "resolve_passed_claim",
      wordIndex,
      resolverId: myPlayerId,
      resolverName: effectivePlayerName,
      resolution,
    });
  };

  const handleSpinWheel = async () => {
    await dispatchAction({
      action: "spin_wheel",
      playerId: simPlayerId || myPlayerId,
      playerName:
        simPlayerId && room?.player_details?.[simPlayerId]?.name
          ? room.player_details[simPlayerId].name
          : effectivePlayerName,
    });
  };

  const handleResolveWheelChoice = async (
    choiceType: "forward" | "back" | "freeze" | "freeze_player",
    targetTeam?: "A" | "B" | "C" | "D",
    targetPlayerId?: string,
    targetPlayerName?: string
  ) => {
    await dispatchAction({
      action: "resolve_wheel_choice",
      playerId: simPlayerId || myPlayerId,
      playerName:
        simPlayerId && room?.player_details?.[simPlayerId]?.name
          ? room.player_details[simPlayerId].name
          : effectivePlayerName,
      choiceType,
      targetTeam,
      targetPlayerId,
      targetPlayerName,
    });
  };

  const handleDevAddGhost = async (targetTeam?: "A" | "B" | "C" | "D") => {
    await dispatchAction({
      action: "dev_add_ghost",
      targetTeam,
    });
  };

  const handleDevTriggerWheel = async (targetTeam?: "A" | "B" | "C" | "D") => {
    await dispatchAction({
      action: "dev_trigger_wheel",
      targetTeam,
    });
  };

  const handleToggleInactive = (targetPlayerId?: string) => {
    dispatchAction({
      action: "toggle_inactive",
      playerId: targetPlayerId || myPlayerId,
      targetPlayerId: targetPlayerId || myPlayerId,
      hostId: myPlayerId,
    });
  };

  const handleAdmitPlayer = (targetPlayerId: string, targetTeam: "A" | "B" | "C" | "D") => {
    dispatchAction({
      action: "admit_player",
      playerId: myPlayerId,
      targetPlayerId,
      targetTeam,
    });
  };

  const handleAutoAdmitAll = () => {
    dispatchAction({
      action: "admit_all_spectators",
      playerId: myPlayerId,
    });
  };

  const handleRenameRoom = (newName: string) => {
    dispatchAction({
      action: "rename_room",
      hostId: myPlayerId,
      roomName: newName,
    });
  };

  const handleRenameTeam = (team: "A" | "B" | "C" | "D", newName: string) => {
    dispatchAction({
      action: "rename_team",
      hostId: myPlayerId,
      team,
      teamName: newName,
    });
  };

  const handleFinishGame = () => {
    dispatchAction({
      action: "finish_game",
      hostId: myPlayerId,
    });
  };

  const handleSwitchPlayerTeam = (targetPlayerId: string, targetTeam: "A" | "B" | "C" | "D") => {
    dispatchAction({
      action: "switch_team",
      playerId: targetPlayerId,
      targetTeam,
    });
  };

  const handleKickPlayer = useCallback(
    async (targetPlayerId: string) => {
      const targetName =
        room?.player_details?.[targetPlayerId]?.name ||
        presencePlayers.find((p) => p.id === targetPlayerId)?.name ||
        "this scholar";

      if (!window.confirm(`Are you sure you want to kick ${targetName} out of this match?`)) {
        return;
      }

      const updated = await dispatchAction({
        action: "kick_player",
        hostId: myPlayerId,
        targetPlayerId,
      });

      if (channelRef.current && updated) {
        channelRef.current.send({
          type: "broadcast",
          event: "room_action",
          payload: { action: "kick_player", room: updated, kickedPlayerId: targetPlayerId },
        });
      }
    },
    [dispatchAction, myPlayerId, presencePlayers, room?.player_details]
  );

  const takenNames = useMemo(() => {
    const names = new Set<string>();
    if (room?.player_details) {
      Object.entries(room.player_details).forEach(([id, detail]) => {
        if (id !== myPlayerId && detail?.name) {
          names.add(detail.name);
        }
      });
    }
    presencePlayers.forEach((p) => {
      if (p.id !== myPlayerId && p.name) {
        names.add(p.name);
      }
    });
    return Array.from(names);
  }, [room?.player_details, presencePlayers, myPlayerId]);

  // Remember joined rooms so Live Arenas on /games can offer a one-tap rejoin
  const recentRoomName = room?.room_name;
  const recentRoomHost = room?.host_name;
  useEffect(() => {
    if (!hasJoinedRoom || !roomCode) return;
    saveRecentArticulateRoom({ code: roomCode, name: recentRoomName, hostName: recentRoomHost });
  }, [hasJoinedRoom, roomCode, recentRoomName, recentRoomHost]);

  // Reactive ejection check if room state indicates user was kicked
  useEffect(() => {
    if (room && hasJoinedRoom && myPlayerId) {
      if (room.kicked_players?.includes(myPlayerId)) {
        removeRecentArticulateRoom(roomCode);
        alert("You have been removed from the room by the host.");
        router.push("/play");
      }
    }
  }, [room, hasJoinedRoom, myPlayerId, router]);

  const isHost = Boolean(room && room.host_id === myPlayerId);

  const otherScholars = useMemo(() => {
    const ids = new Set<string>();

    (room?.teams?.teamA?.playerIds || []).forEach((id) => ids.add(id));
    (room?.teams?.teamB?.playerIds || []).forEach((id) => ids.add(id));
    (room?.teams?.teamC?.playerIds || []).forEach((id) => ids.add(id));
    (room?.teams?.teamD?.playerIds || []).forEach((id) => ids.add(id));
    (room?.spectators || []).forEach((id) => ids.add(id));
    (room?.active_players || []).forEach((id) => ids.add(id));
    Object.keys(room?.player_details || {}).forEach((id) => ids.add(id));
    presencePlayers.forEach((p) => ids.add(p.id));

    ids.delete(myPlayerId);
    (room?.kicked_players || []).forEach((id) => ids.delete(id));

    return Array.from(ids)
      .map((id) => {
        const detail = room?.player_details?.[id];
        const pres = presencePlayers.find((p) => p.id === id);
        const known = knownNames[id];
        const cleanId = id.replace(/^guest-/, "");
        const name =
          detail?.name && detail.name !== "Scholar" && detail.name !== "Learner" && !detail.name.startsWith("Scholar (")
            ? detail.name
            : pres?.name && pres.name !== "Scholar" && pres.name !== "Learner" && !pres.name.startsWith("Scholar (")
            ? pres.name
            : known?.name && known.name !== "Scholar" && known.name !== "Learner" && !known.name.startsWith("Scholar (")
            ? known.name
            : `Player (${cleanId.slice(0, 5)})`;
        const avatar =
          detail?.avatar || pres?.avatar || known?.avatar || "/avatars/avatar-scholar.svg";
        const isOnline = Boolean(pres);
        const isInactive = Boolean(room?.inactive_players?.includes(id));

        let teamKey: "A" | "B" | "C" | "D" | "Spectator" | "Waiting" = "Waiting";
        let teamLabel = "Waiting";
        if (room?.teams?.teamA?.playerIds?.includes(id)) {
          teamKey = "A";
          teamLabel = room.teams.teamA.name || "Team A";
        } else if (room?.teams?.teamB?.playerIds?.includes(id)) {
          teamKey = "B";
          teamLabel = room.teams.teamB.name || "Team B";
        } else if (room?.teams?.teamC?.playerIds?.includes(id)) {
          teamKey = "C";
          teamLabel = room.teams.teamC.name || "Team C";
        } else if (room?.teams?.teamD?.playerIds?.includes(id)) {
          teamKey = "D";
          teamLabel = room.teams.teamD.name || "Team D";
        } else if (room?.spectators?.includes(id)) {
          teamKey = "Spectator";
          teamLabel = "Spectator Lounge";
        }

        return {
          id,
          name,
          avatar,
          isOnline,
          isInactive,
          teamKey,
          teamLabel,
        };
      })
      .sort((a, b) => {
        if (a.isOnline !== b.isOnline) return a.isOnline ? -1 : 1;
        if (a.isInactive !== b.isInactive) return a.isInactive ? 1 : -1;
        return a.name.localeCompare(b.name);
      });
  }, [room, presencePlayers, myPlayerId, knownNames]);

  const isHostOnline = useMemo(() => {
    if (!room?.host_id) return true;
    if (room.host_id === myPlayerId) return true;
    if (!isSupabaseConfigured) return true;
    if (presencePlayers.length === 0) return true;
    return presencePlayers.some((p) => p.id === room.host_id);
  }, [room?.host_id, myPlayerId, presencePlayers]);

  useEffect(() => {
    if (!isHost || otherScholars.length === 0) return;

    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "You are currently the host of this match. Please transfer host privilege before leaving.";
      return e.returnValue;
    };

    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => {
      window.removeEventListener("beforeunload", handleBeforeUnload);
    };
  }, [isHost, otherScholars.length]);

  const handleTransferHost = useCallback(
    async (targetPlayerId: string) => {
      const targetName =
        room?.player_details?.[targetPlayerId]?.name ||
        presencePlayers.find((p) => p.id === targetPlayerId)?.name ||
        "this scholar";

      if (
        !window.confirm(
          `Transfer room host privileges to ${targetName}? They will be able to control game settings, player admittance, and round starts.`
        )
      ) {
        return;
      }

      const updated = await dispatchAction({
        action: "transfer_host",
        hostId: myPlayerId,
        targetPlayerId,
      });

      if (channelRef.current && updated) {
        channelRef.current.send({
          type: "broadcast",
          event: "room_action",
          payload: { action: "transfer_host", room: updated, previousHostId: myPlayerId, newHostId: targetPlayerId },
        });
      }
    },
    [dispatchAction, myPlayerId, presencePlayers, room?.player_details]
  );

  const handleClaimHost = useCallback(async () => {
    if (
      !window.confirm(
        "The current host appears offline or has left. Would you like to claim host privileges for this match?"
      )
    ) {
      return;
    }
    const updated = await dispatchAction({
      action: "claim_host",
      playerId: myPlayerId,
      playerName: effectivePlayerName,
    });
    if (channelRef.current && updated) {
      channelRef.current.send({
        type: "broadcast",
        event: "room_action",
        payload: { action: "claim_host", room: updated, previousHostId: room?.host_id, newHostId: myPlayerId },
      });
    }
  }, [dispatchAction, effectivePlayerName, myPlayerId, room?.host_id]);

  const handleLeaveRoom = () => {
    if (isHost && otherScholars.length > 0) {
      const firstCandidate = otherScholars.find((s) => s.isOnline && !s.isInactive) || otherScholars[0];
      setSelectedSuccessorId(firstCandidate?.id || "");
    }
    setShowLeaveConfirmModal(true);
  };

  const handleConfirmLeave = async (customSuccessorId?: string) => {
    if (isLeaving) return;
    setIsLeaving(true);
    try {
      const successor = customSuccessorId || selectedSuccessorId;
      setShowLeaveConfirmModal(false);
      const updated = await dispatchAction({
        action: "leave_room",
        playerId: myPlayerId,
        newHostId: isHost && otherScholars.length > 0 ? successor : undefined,
      });

      if (channelRef.current && updated) {
        channelRef.current.send({
          type: "broadcast",
          event: "room_action",
          payload: {
            action: "leave_room",
            room: updated,
            leftPlayerId: myPlayerId,
            newHostId: isHost ? successor : undefined,
          },
        });
      }

      removeRecentArticulateRoom(roomCode);
      router.push("/play");
    } finally {
      setIsLeaving(false);
    }
  };

  const handleManualRefresh = async () => {
    if (isRefreshing) return;
    setIsRefreshing(true);
    try {
      await fetchRoomState();
      if (channelRef.current && isSupabaseConfigured) {
        channelRef.current.track({
          id: myPlayerId,
          name: effectivePlayerName,
          avatar: myAvatar,
          isHost: room?.host_id === myPlayerId,
          joinedAt: Date.now(),
        });
      }
    } finally {
      setTimeout(() => setIsRefreshing(false), 600);
    }
  };

  if (loading) {
    return (
      <div className="min-h-full md:min-h-dvh flex flex-col items-center justify-center p-6 text-center space-y-4">
        <div className="relative flex items-center justify-center">
          <div className="absolute -inset-4 rounded-full border border-[var(--gold)]/30 border-dashed animate-[spin_10s_linear_infinite]" />
          <FeyLogo size={48} spinning={true} />
        </div>
        <p className="font-space font-bold text-sm text-[var(--text-dim)]">
          Connecting to Articulate Room {roomCode}...
        </p>
      </div>
    );
  }

  if (error || !room) {
    return (
      <div className="min-h-full md:min-h-dvh flex flex-col items-center justify-center p-6 text-center space-y-4 max-w-md mx-auto">
        <AlertCircle className="w-10 h-10 text-[var(--terra)]" />
        <h2 className="font-space font-bold text-xl text-[var(--text)]">
          Room Unavailable
        </h2>
        <p className="text-sm text-[var(--text-dim)]">{error || "Could not find room."}</p>
        <Link
          href="/play"
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[var(--terra)] text-white text-xs font-bold"
        >
          <ArrowLeft className="w-4 h-4" /> Back to Parlor
        </Link>
      </div>
    );
  }

  const isPlaying = room.status === "playing";

  // Allow switching perspective in local dev mode (View as Yourself vs View as Ghost Rival)
  const viewPlayerId = simPlayerId || myPlayerId;
  const viewPlayerName =
    simPlayerId && room.player_details?.[simPlayerId]?.name
      ? room.player_details[simPlayerId].name
      : effectivePlayerName;
  const isViewHost = Boolean(room && room.host_id === viewPlayerId);

  const myPlayerNameNormalized = (viewPlayerName || "").trim().toLowerCase();
  const currentSpeakerNameNormalized = (room.current_turn?.speakerName || "").trim().toLowerCase();

  const isSpeakerByName = Boolean(
    myPlayerNameNormalized &&
    myPlayerNameNormalized !== "scholar" &&
    myPlayerNameNormalized !== "learner" &&
    currentSpeakerNameNormalized &&
    currentSpeakerNameNormalized === myPlayerNameNormalized
  );

  const isSpeakerById = Boolean(
    room.current_turn?.speakerId === viewPlayerId ||
    (room.player_details?.[room.current_turn?.speakerId || ""] &&
      room.player_details[room.current_turn?.speakerId || ""].id === viewPlayerId)
  );

  const isSpeaker = isPlaying && (isSpeakerById || isSpeakerByName);
  const isMeInactive = Boolean(room.inactive_players?.includes(viewPlayerId));

  const isPlayerInTeamA = Boolean(
    (room.teams?.teamA?.playerIds || []).includes(viewPlayerId) ||
    (room.teams?.teamA?.playerIds || []).some(
      (pid) =>
        room.player_details?.[pid]?.id === viewPlayerId ||
        (myPlayerNameNormalized &&
          myPlayerNameNormalized !== "scholar" &&
          room.player_details?.[pid]?.name?.trim().toLowerCase() === myPlayerNameNormalized)
    )
  );

  const isPlayerInTeamB = Boolean(
    (room.teams?.teamB?.playerIds || []).includes(viewPlayerId) ||
    (room.teams?.teamB?.playerIds || []).some(
      (pid) =>
        room.player_details?.[pid]?.id === viewPlayerId ||
        (myPlayerNameNormalized &&
          myPlayerNameNormalized !== "scholar" &&
          room.player_details?.[pid]?.name?.trim().toLowerCase() === myPlayerNameNormalized)
    )
  );

  const isPlayerInTeamC = Boolean(
    (room.teams?.teamC?.playerIds || []).includes(viewPlayerId) ||
    (room.teams?.teamC?.playerIds || []).some(
      (pid) =>
        room.player_details?.[pid]?.id === viewPlayerId ||
        (myPlayerNameNormalized &&
          myPlayerNameNormalized !== "scholar" &&
          room.player_details?.[pid]?.name?.trim().toLowerCase() === myPlayerNameNormalized)
    )
  );

  const isPlayerInTeamD = Boolean(
    (room.teams?.teamD?.playerIds || []).includes(viewPlayerId) ||
    (room.teams?.teamD?.playerIds || []).some(
      (pid) =>
        room.player_details?.[pid]?.id === viewPlayerId ||
        (myPlayerNameNormalized &&
          myPlayerNameNormalized !== "scholar" &&
          room.player_details?.[pid]?.name?.trim().toLowerCase() === myPlayerNameNormalized)
    )
  );

  const isInMatch = isPlayerInTeamA || isPlayerInTeamB || isPlayerInTeamC || isPlayerInTeamD;
  const myTeam: "A" | "B" | "C" | "D" | null = isPlayerInTeamA
    ? "A"
    : isPlayerInTeamB
    ? "B"
    : isPlayerInTeamC
    ? "C"
    : isPlayerInTeamD
    ? "D"
    : null;

  // Decide if this user must view Spectator Lounge:
  // ONLY show spectator lounge if they are not in the match, not the speaker, and explicitly marked spectator or room is locked
  const showSpectatorLounge =
    isPlaying && !isSpeaker && !isInMatch && (isSpectator || room.locked);

  const allKnownParticipantIds = Array.from(
    new Set([
      ...(room.spectators || []),
      ...(presencePlayers || []).map((p) => p.id),
      ...Object.keys(room.player_details || {}),
    ])
  );
  const waitingScholarsCount = allKnownParticipantIds.filter(
    (id) =>
      !(room.teams?.teamA?.playerIds || []).includes(id) &&
      !(room.teams?.teamB?.playerIds || []).includes(id) &&
      !(room.teams?.teamC?.playerIds || []).includes(id) &&
      !(room.teams?.teamD?.playerIds || []).includes(id)
  ).length;

  const speakerId = room.current_turn?.speakerId;
  const rawSpeakerName = room.current_turn?.speakerName;
  const activeSpeakerName =
    rawSpeakerName &&
    rawSpeakerName !== "Scholar" &&
    rawSpeakerName !== "Learner" &&
    !rawSpeakerName.startsWith("Scholar (")
      ? rawSpeakerName
      : speakerId
      ? room.player_details?.[speakerId]?.name &&
        room.player_details[speakerId].name !== "Scholar" &&
        room.player_details[speakerId].name !== "Learner" &&
        !room.player_details[speakerId].name.startsWith("Scholar (")
        ? room.player_details[speakerId].name
        : presencePlayers?.find((p) => p.id === speakerId)?.name &&
          presencePlayers.find((p) => p.id === speakerId)!.name !== "Scholar" &&
          presencePlayers.find((p) => p.id === speakerId)!.name !== "Learner" &&
          !presencePlayers.find((p) => p.id === speakerId)!.name.startsWith("Scholar (")
        ? presencePlayers.find((p) => p.id === speakerId)!.name
        : knownNames?.[speakerId]?.name &&
          knownNames[speakerId].name !== "Scholar" &&
          knownNames[speakerId].name !== "Learner" &&
          !knownNames[speakerId].name.startsWith("Scholar (")
        ? knownNames[speakerId].name
        : speakerId === room.host_id && room.host_name && room.host_name !== "Scholar" && room.host_name !== "Scholar Host"
        ? room.host_name
        : rawSpeakerName && rawSpeakerName !== "Scholar" && rawSpeakerName !== "Learner" && !rawSpeakerName.startsWith("Scholar (")
        ? rawSpeakerName
        : "Speaker"
      : rawSpeakerName && rawSpeakerName !== "Scholar" && rawSpeakerName !== "Learner" && !rawSpeakerName.startsWith("Scholar (")
      ? rawSpeakerName
      : "Speaker";

  return (
    <div className="min-h-full md:min-h-dvh p-3.5 sm:p-6 md:p-8 max-w-6xl mx-auto flex flex-col justify-center relative overflow-hidden">
      {/* Floating Animated Reactions */}
      <div className="fixed inset-0 pointer-events-none z-50 overflow-hidden">
        <AnimatePresence>
          {reactions.map((r) => (
            <motion.div
              key={r.id}
              initial={{ opacity: 1, y: "90vh", scale: 0.6 }}
              animate={{ opacity: 0, y: "10vh", scale: 1.4 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 2.2, ease: "easeOut" }}
              className="absolute text-3xl select-none"
              style={{ left: `${r.x}%` }}
            >
              {r.emoji}
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      {/* Host Privilege Toast / Notification */}
      <AnimatePresence>
        {hostNotification && (
          <motion.div
            initial={{ opacity: 0, y: -20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -20, scale: 0.95 }}
            className="fixed top-[max(1rem,env(safe-area-inset-top))] left-1/2 -translate-x-1/2 z-50 bg-[var(--bg-card)] border border-[var(--gold)]/50 text-[var(--text)] px-4 py-2.5 rounded-2xl shadow-2xl flex items-center gap-2.5 text-xs font-space font-bold max-w-[calc(100vw-2rem)]"
          >
            <span>{hostNotification}</span>
            <button
              type="button"
              onClick={() => setHostNotification(null)}
              className="text-[var(--text-mute)] hover:text-[var(--text)] ml-1 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Top Navigation Bar */}
      <div className="flex items-center justify-between pb-3 sm:pb-4 mb-3 sm:mb-4 border-b border-[var(--border-dim)]/50 flex-wrap gap-2">
        <button
          type="button"
          onClick={handleLeaveRoom}
          className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--text-dim)] hover:text-[var(--text)] transition cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> Back to Parlor
        </button>

        <div className="flex items-center gap-2 sm:gap-3">
          {isInMatch && (
            <button
              type="button"
              onClick={() => handleToggleInactive()}
              className={`px-2.5 py-1 rounded-lg text-xs font-bold transition flex items-center gap-1.5 cursor-pointer shadow-2xs border ${
                isMeInactive
                  ? "bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30"
                  : "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20"
              }`}
              title={isMeInactive ? "You are marked Away. Click to mark Active." : "Click to mark Away / Inactive."}
            >
              {isMeInactive ? (
                <>
                  <Moon className="w-3 h-3 text-amber-500" />
                  <span className="hidden sm:inline">Away</span>
                </>
              ) : (
                <>
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                  <span className="hidden sm:inline">Active</span>
                </>
              )}
            </button>
          )}

          <button
            type="button"
            onClick={handleLeaveRoom}
            className="px-2.5 py-1 rounded-lg text-xs font-bold bg-red-500/10 hover:bg-red-500/20 text-red-600 dark:text-red-400 border border-red-500/25 transition flex items-center gap-1 cursor-pointer shadow-2xs"
            title="Leave room"
          >
            <LogOut className="w-3 h-3" />
            <span className="hidden sm:inline">Leave</span>
          </button>

          {/* Manual Refresh / Sync Button */}
          <button
            type="button"
            onClick={handleManualRefresh}
            disabled={isRefreshing}
            className="px-2.5 py-1 rounded-lg text-xs font-bold bg-[var(--bg-card)] hover:bg-[var(--bg-hover)] text-[var(--text-dim)] hover:text-[var(--text)] border border-[var(--border-dim)] transition flex items-center gap-1.5 cursor-pointer shadow-2xs"
            title="Sync & refresh room state"
          >
            <RotateCw className={`w-3 h-3 text-[var(--olive)] ${isRefreshing ? "animate-spin" : ""}`} />
            <span className="hidden sm:inline">{isRefreshing ? "Syncing..." : "Sync"}</span>
          </button>

          {/* Lobby & Player Roster Queue Button */}
          <button
            type="button"
            onClick={() => setShowLobbyQueueModal(true)}
            className={`px-2.5 py-1 rounded-lg text-xs font-bold border transition flex items-center gap-1.5 cursor-pointer shadow-2xs ${
              waitingScholarsCount > 0
                ? "bg-[var(--gold)]/15 hover:bg-[var(--gold)]/25 text-[var(--gold)] border-[var(--gold)]/30 font-extrabold"
                : "bg-[var(--bg-card)] hover:bg-[var(--bg-hover)] text-[var(--text-dim)] hover:text-[var(--text)] border border-[var(--border-dim)]"
            }`}
            title="View Lobby & Waiting Players Queue"
          >
            <Users className="w-3.5 h-3.5 text-[var(--olive)]" />
            <span className="hidden sm:inline">Lobby</span>
            {waitingScholarsCount > 0 && (
              <span className="bg-[var(--gold)] text-black text-[10px] font-extrabold px-1.5 py-0.2 rounded-full animate-pulse">
                {waitingScholarsCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              setIdentityModalMode("edit");
              setShowIdentityModal(true);
            }}
            className="flex items-center gap-1.5 text-xs font-bold text-[var(--text-dim)] hover:text-[var(--text)] transition cursor-pointer px-2 py-1 rounded-lg hover:bg-[var(--bg-card)] border border-transparent hover:border-[var(--border-dim)]"
            title="Click to change your player name"
          >
            <span className="w-2 h-2 rounded-full bg-emerald-500" />
            <span className="truncate max-w-[110px] sm:max-w-none">{effectivePlayerName}</span>
            <Edit2 className="w-3 h-3 text-[var(--text-mute)] opacity-70" />
          </button>
          {isHost && (
            <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase bg-amber-500/10 text-amber-600 border border-amber-500/30">
              Host
            </span>
          )}
        </div>
      </div>

      {/* Local Dev Playtest Simulator Toolbar (Only visible on localhost) */}
      {isLocalDev && (
        <div className="mb-3 p-2.5 sm:p-3 rounded-2xl bg-[var(--bg-card)] border-2 border-dashed border-[var(--gold)]/60 flex flex-wrap items-center justify-between gap-2 text-xs shadow-sm">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="px-2 py-0.5 rounded-md bg-[var(--gold)] text-black font-mono font-extrabold text-[10px] uppercase">
              Dev Playtest
            </span>

            {/* Perspective Switcher Pills */}
            <div className="flex items-center gap-1 flex-wrap">
              <span className="text-[10px] font-bold text-[var(--text-mute)] mr-0.5">
                View As:
              </span>
              <button
                type="button"
                onClick={() => setSimPlayerId(null)}
                className={`px-2.5 py-1 rounded-lg font-space font-bold text-[11px] border transition cursor-pointer flex items-center gap-1 ${
                  !simPlayerId
                    ? "bg-[var(--olive)] text-white border-[var(--olive)] shadow-2xs"
                    : "bg-[var(--bg)] text-[var(--text-dim)] border-[var(--border-dim)] hover:text-[var(--text)]"
                }`}
              >
                <span>You ({effectivePlayerName})</span>
              </button>

              {Object.values(room.player_details || {})
                .filter((p) => p.id !== myPlayerId)
                .map((p) => {
                  const pTeam = (room.teams.teamA.playerIds || []).includes(p.id)
                    ? room.teams.teamA.name
                    : (room.teams.teamB.playerIds || []).includes(p.id)
                    ? room.teams.teamB.name
                    : (room.teams.teamC?.playerIds || []).includes(p.id)
                    ? room.teams.teamC?.name
                    : (room.teams.teamD?.playerIds || []).includes(p.id)
                    ? room.teams.teamD?.name
                    : "Spectator";
                  const isActiveSim = simPlayerId === p.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setSimPlayerId(p.id)}
                      className={`px-2.5 py-1 rounded-lg font-space font-bold text-[11px] border transition cursor-pointer flex items-center gap-1 ${
                        isActiveSim
                          ? "bg-[var(--terra)] text-white border-[var(--terra)] shadow-2xs"
                          : "bg-[var(--bg)] text-[var(--text-dim)] border-[var(--border-dim)] hover:text-[var(--text)]"
                      }`}
                    >
                      <span>{p.name}</span>
                      <span className="text-[9px] opacity-80">({pTeam})</span>
                    </button>
                  );
                })}
            </div>
          </div>

          {/* 1-Click Ghost & Wheel Triggers */}
          <div className="flex items-center gap-1.5 flex-wrap">
            <button
              type="button"
              onClick={() => handleDevAddGhost("A")}
              className="px-2.5 py-1 rounded-lg bg-red-500/15 hover:bg-red-500/25 text-red-600 dark:text-red-300 border border-red-500/30 font-space font-bold text-[11px] cursor-pointer transition"
              title="Spawn a simulated teammate on Team Alpha"
            >
              + Ghost to Alpha
            </button>
            <button
              type="button"
              onClick={() => handleDevAddGhost("B")}
              className="px-2.5 py-1 rounded-lg bg-blue-500/15 hover:bg-blue-500/25 text-blue-600 dark:text-blue-300 border border-blue-500/30 font-space font-bold text-[11px] cursor-pointer transition"
              title="Spawn a simulated opponent on Team Omega"
            >
              + Ghost to Omega
            </button>
            <button
              type="button"
              onClick={() => handleDevTriggerWheel(myTeam || "A")}
              className="px-2.5 py-1 rounded-lg bg-[var(--gold)]/20 hover:bg-[var(--gold)]/30 text-[var(--text)] border border-[var(--gold)]/50 font-space font-bold text-[11px] cursor-pointer transition"
              title="Jump active team to Tile 7 / 14 and open the Wheel Checkpoint immediately"
            >
              🎡 Jump to Wheel (Tile 7)
            </button>
          </div>
        </div>
      )}

      {/* Offline Host Recovery Banner */}
      {!isViewHost && !isHostOnline && (
        <div className="mb-4 p-3 sm:p-3.5 rounded-2xl bg-amber-500/15 border-2 border-amber-500/40 flex items-center justify-between gap-3 text-xs shadow-xs">
          <div className="flex items-center gap-2.5 text-amber-950 font-space font-bold">
            <AlertTriangle className="w-4 h-4 shrink-0 text-amber-700" />
            <span className="text-amber-950 font-bold">
              The host (<span className="text-amber-900 font-extrabold">{room.host_name || "Host"}</span>) appears offline. Claim host privileges to keep the match running!
            </span>
          </div>
          <button
            type="button"
            onClick={handleClaimHost}
            className="px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 active:scale-95 text-neutral-950 font-space font-extrabold text-xs flex items-center gap-1.5 transition cursor-pointer shadow-sm whitespace-nowrap shrink-0"
          >
            <Crown className="w-4 h-4 text-neutral-950" />
            <span>Claim Host</span>
          </button>
        </div>
      )}

      {/* Dynamic View Router */}
      <RoomErrorBoundary onReset={() => fetchRoomState()}>
        <AnimatePresence mode="popLayout">
          {showSpectatorLounge ? (
            <motion.div
              key="spectator"
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -15 }}
            >
              <SpectatorLounge
                room={room}
                secondsRemaining={secondsRemaining}
                myPlayerId={viewPlayerId}
                onSendReaction={handleSendReaction}
                presencePlayers={presencePlayers}
                knownNames={knownNames}
              />
            </motion.div>
          ) : room.status === "lobby" ? (
            <motion.div
              key="lobby"
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -15 }}
            >
              <RoomLobby
                room={room}
                myPlayerId={viewPlayerId}
                isHost={isViewHost}
                isStartingRound={isStartingRound}
                presencePlayers={presencePlayers}
                knownNames={knownNames}
                onStartRound={handleStartRound}
                onSwitchTeam={handleSwitchTeam}
                onShuffleTeams={handleShuffleTeams}
                onUpdateSettings={handleUpdateSettings}
                onToggleInactive={handleToggleInactive}
                onKickPlayer={handleKickPlayer}
                onLeaveRoom={handleLeaveRoom}
                onTransferHost={handleTransferHost}
                onClaimHost={handleClaimHost}
                isHostOnline={isHostOnline}
                onEditName={() => {
                  setIdentityModalMode("edit");
                  setShowIdentityModal(true);
                }}
                onOpenLobbyQueue={() => setShowLobbyQueueModal(true)}
                onAdmitPlayer={handleAdmitPlayer}
                onAutoAdmitAll={handleAutoAdmitAll}
                onRenameRoom={handleRenameRoom}
                onRenameTeam={handleRenameTeam}
              />
            </motion.div>
          ) : room.status === "playing" ? (
            isSpeaker ? (
              <motion.div
                key="speaker"
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -15 }}
              >
                <RoomSpeakerView
                  room={room}
                  secondsRemaining={secondsRemaining}
                  onScoreWord={handleScoreWord}
                  onPassWord={handlePassWord}
                  onEndRound={handleEndRound}
                />
              </motion.div>
            ) : (
              <motion.div
                key="guesser"
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -15 }}
              >
                <RoomGuesserView
                  room={room}
                  secondsRemaining={secondsRemaining}
                  myPlayerId={viewPlayerId}
                  myTeam={myTeam}
                  onSendReaction={handleSendReaction}
                  speakerName={activeSpeakerName}
                  presencePlayers={presencePlayers}
                  knownNames={knownNames}
                />
              </motion.div>
            )
          ) : room.status === "round_end" ? (
            <motion.div
              key="round_end"
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -15 }}
            >
              <RoomRoundEnd
                room={room}
                myPlayerId={viewPlayerId}
                myPlayerName={viewPlayerName}
                isHost={isViewHost}
                isStartingRound={isStartingRound}
                presencePlayers={presencePlayers}
                knownNames={knownNames}
                onStartNextRound={handleStartRound}
                onDisputeWord={handleDisputeWord}
                onResolveDispute={handleResolveDispute}
                onClaimPassedWord={handleClaimPassedWord}
                onResolvePassedClaim={handleResolvePassedClaim}
                onFinishGame={handleFinishGame}
                onToggleInactive={handleToggleInactive}
                onLeaveRoom={handleLeaveRoom}
                onTransferHost={handleTransferHost}
                onClaimHost={handleClaimHost}
                isHostOnline={isHostOnline}
                onOpenLobbyQueue={() => setShowLobbyQueueModal(true)}
                onAdmitPlayer={handleAdmitPlayer}
                onAutoAdmitAll={handleAutoAdmitAll}
                onSpinWheel={handleSpinWheel}
                onResolveWheelChoice={handleResolveWheelChoice}
              />
            </motion.div>
          ) : room.status === "game_over" ? (
            <motion.div
              key="game_over"
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -15 }}
            >
              <RoomGameOver
                room={room}
                isHost={isHost}
                myPlayerId={myPlayerId}
                presencePlayers={presencePlayers}
                knownNames={knownNames}
                onResetGame={handleResetGame}
                onClaimHost={handleClaimHost}
                isHostOnline={isHostOnline}
                onLeaveRoom={handleLeaveRoom}
              />
            </motion.div>
          ) : (
            <div className="surface rounded-3xl p-8 border border-[var(--border-dim)] text-center space-y-3 my-auto">
              <div className="flex justify-center">
                <FeyLogo size={28} spinning={true} />
              </div>
              <p className="text-sm font-space font-bold text-[var(--text-dim)]">
                Synchronizing game room...
              </p>
            </div>
          )}
        </AnimatePresence>
      </RoomErrorBoundary>

      {/* Waiting Lobby & Scholar Roster Modal */}
      <LobbyQueueModal
        isOpen={showLobbyQueueModal}
        onClose={() => setShowLobbyQueueModal(false)}
        room={room}
        myPlayerId={myPlayerId}
        isHost={isHost}
        presencePlayers={presencePlayers}
        knownNames={knownNames}
        onAdmitPlayer={handleAdmitPlayer}
        onAutoAdmitAll={handleAutoAdmitAll}
        onSwitchPlayerTeam={handleSwitchPlayerTeam}
        onToggleInactive={handleToggleInactive}
        onKickPlayer={handleKickPlayer}
        onTransferHost={handleTransferHost}
      />

      {/* Player Identity Name Gate & In-Match Rename Modal */}
      <PlayerIdentityModal
        isOpen={showIdentityModal}
        mode={identityModalMode}
        roomCode={roomCode}
        hostName={room?.host_name}
        currentName={effectivePlayerName !== "Scholar" ? effectivePlayerName : ""}
        currentAvatar={myAvatar}
        takenNames={takenNames}
        onSave={handleSaveIdentity}
        onClose={() => {
          if (identityModalMode === "edit" || hasJoinedRoom) {
            setShowIdentityModal(false);
          }
        }}
      />

      {/* 3-Second Pre-Round Countdown Overlay */}
      <AnimatePresence>
        {isPlaying && countdownRemaining !== null && room?.current_turn && (
          <RoundCountdownOverlay
            count={countdownRemaining}
            roundNumber={room.current_turn.roundNumber}
            speakerName={activeSpeakerName}
            activeTeamName={
              room.current_turn.activeTeam === "A"
                ? room.teams.teamA.name
                : room.current_turn.activeTeam === "B"
                ? room.teams.teamB.name
                : room.current_turn.activeTeam === "C"
                ? room.teams.teamC?.name || "Team Delta"
                : room.teams.teamD?.name || "Team Sigma"
            }
            activeTeamColor={
              room.current_turn.activeTeam === "A"
                ? room.teams.teamA.color
                : room.current_turn.activeTeam === "B"
                ? room.teams.teamB.color
                : room.current_turn.activeTeam === "C"
                ? room.teams.teamC?.color || "#10B981"
                : room.teams.teamD?.color || "#F59E0B"
            }
            isSpeaker={isSpeaker}
            myTeam={myTeam}
            activeTeam={room.current_turn.activeTeam}
            onDismiss={() => {
              if (activeTurnKey) {
                dismissedCountdownsRef.current.add(activeTurnKey);
              }
              setCountdownRemaining(null);
            }}
          />
        )}
      </AnimatePresence>

      {/* Leave & Host Transfer Modal */}
      {showLeaveConfirmModal && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="surface rounded-3xl p-6 max-w-md w-full border border-[var(--border-dim)] shadow-2xl space-y-4 text-center animate-in fade-in zoom-in-95 duration-200">
            {isHost && otherScholars.length > 0 ? (
              <>
                <div className="w-14 h-14 rounded-2xl bg-amber-500/15 text-amber-500 flex items-center justify-center mx-auto text-2xl shadow-inner border border-amber-500/30">
                  <Crown className="w-7 h-7" />
                </div>

                <div className="space-y-1">
                  <h3 className="font-space font-extrabold text-xl text-[var(--text)]">
                    Transfer Host Privileges
                  </h3>
                  <p className="text-xs text-[var(--text-dim)] leading-relaxed">
                    You are the room host. Before leaving, please select someone to become the new host so other players can continue playing.
                  </p>
                </div>

                {/* Candidate Selection List */}
                <div className="space-y-1.5 text-left pt-1">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-mute)] px-1">
                    Select New Host:
                  </span>
                  <div className="max-h-56 overflow-y-auto space-y-2 pr-1">
                    {otherScholars.map((scholar) => {
                      const isSelected = selectedSuccessorId === scholar.id;
                      return (
                        <button
                          key={scholar.id}
                          type="button"
                          onClick={() => setSelectedSuccessorId(scholar.id)}
                          className={`w-full p-2.5 rounded-2xl border transition flex items-center justify-between gap-3 cursor-pointer text-left ${
                            isSelected
                              ? "bg-amber-500/15 border-amber-500 text-[var(--text)] shadow-xs ring-1 ring-amber-500/50"
                              : "bg-[var(--bg-card)] border-[var(--border-dim)] hover:border-[var(--text-dim)] text-[var(--text)]"
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <img
                              src={scholar.avatar}
                              alt={scholar.name}
                              className="w-8 h-8 rounded-full border border-[var(--border-dim)] shrink-0 object-cover bg-white/10"
                            />
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <span className="font-space font-bold text-xs truncate">
                                  {scholar.name}
                                </span>
                                {scholar.isOnline ? (
                                  <span
                                    className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse shrink-0"
                                    title="Online in room"
                                  />
                                ) : (
                                  <span className="text-[9px] text-[var(--text-mute)] shrink-0">
                                    (offline)
                                  </span>
                                )}
                              </div>
                              <div className="flex items-center gap-1 mt-0.5">
                                <span className="text-[10px] text-[var(--text-dim)] font-medium">
                                  {scholar.teamLabel}
                                </span>
                                {scholar.isInactive && (
                                  <span className="text-[9px] text-amber-500 font-bold flex items-center gap-0.5">
                                    • Away
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>

                          <div
                            className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 ${
                              isSelected
                                ? "border-amber-500 bg-amber-500 text-black"
                                : "border-[var(--border-dim)] bg-transparent"
                            }`}
                          >
                            {isSelected && <Crown className="w-3 h-3" />}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-2 pt-2">
                  <button
                    type="button"
                    disabled={!selectedSuccessorId || isLeaving}
                    onClick={() => handleConfirmLeave()}
                    className="w-full py-3 px-4 rounded-xl font-space font-extrabold text-xs bg-amber-500 hover:bg-amber-600 disabled:opacity-50 text-black shadow-md transition flex items-center justify-center gap-2 cursor-pointer touch-manipulation select-none active:scale-[0.98]"
                  >
                    {isLeaving ? (
                      <>
                        <FeyLogo size={16} spinning={true} />
                        <span>Transferring Host & Leaving...</span>
                      </>
                    ) : (
                      <>
                        <Crown className="w-4 h-4" />
                        <span>
                          Transfer to{" "}
                          {otherScholars.find((s) => s.id === selectedSuccessorId)?.name || "Selected Player"}{" "}
                          & Leave
                        </span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      handleToggleInactive();
                      setShowLeaveConfirmModal(false);
                    }}
                    className="w-full py-2.5 px-4 rounded-xl font-space font-bold text-xs bg-[var(--bg-card)] hover:bg-[var(--bg-hover)] text-[var(--text-dim)] border border-[var(--border-dim)] transition flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Moon className="w-4 h-4 text-amber-500" />
                    <span>Set Status to Away (Keep Slot & Stay in Room)</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowLeaveConfirmModal(false)}
                    className="w-full py-2 text-xs font-bold text-[var(--text-mute)] hover:text-[var(--text)] transition cursor-pointer"
                  >
                    Stay in Match
                  </button>
                </div>
              </>
            ) : isHost ? (
              <>
                <div className="w-12 h-12 rounded-2xl bg-red-500/10 text-red-600 flex items-center justify-center mx-auto text-xl">
                  <LogOut className="w-6 h-6" />
                </div>

                <div className="space-y-1">
                  <h3 className="font-space font-extrabold text-lg text-[var(--text)]">
                    Leave Match?
                  </h3>
                  <p className="text-xs text-[var(--text-dim)]">
                    You are the host and only player currently in this room. Leaving will end your session.
                  </p>
                </div>

                <div className="space-y-2 pt-2">
                  <button
                    type="button"
                    onClick={() => handleConfirmLeave()}
                    className="w-full py-3 px-4 rounded-xl font-space font-bold text-xs bg-red-500/15 hover:bg-red-500/25 text-red-600 dark:text-red-400 border border-red-500/30 transition flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <LogOut className="w-4 h-4" />
                    <span>Leave Match</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowLeaveConfirmModal(false)}
                    className="w-full py-2 text-xs font-bold text-[var(--text-mute)] hover:text-[var(--text)] transition cursor-pointer"
                  >
                    Stay in Match
                  </button>
                </div>
              </>
            ) : (
              <>
                <div className="w-12 h-12 rounded-2xl bg-amber-500/10 text-amber-600 flex items-center justify-center mx-auto text-xl">
                  <Moon className="w-6 h-6" />
                </div>

                <div className="space-y-1">
                  <h3 className="font-space font-extrabold text-lg text-[var(--text)]">
                    Stepping Away?
                  </h3>
                  <p className="text-xs text-[var(--text-dim)]">
                    If you just need a short break, set your status to <strong>Away</strong> so your team keeps your slot. You can also leave the match completely.
                  </p>
                </div>

                <div className="space-y-2 pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      handleToggleInactive();
                      setShowLeaveConfirmModal(false);
                    }}
                    className="w-full py-3 px-4 rounded-xl font-space font-bold text-xs bg-amber-500/15 hover:bg-amber-500/25 text-amber-950 border border-amber-500/40 transition flex items-center justify-center gap-2 cursor-pointer shadow-xs"
                  >
                    <Moon className="w-4 h-4" />
                    <span>Set Status to Away (Keep Slot)</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleConfirmLeave()}
                    className="w-full py-2.5 px-4 rounded-xl font-space font-bold text-xs bg-red-500/10 hover:bg-red-500/20 text-red-600 dark:text-red-400 border border-red-500/25 transition flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <LogOut className="w-4 h-4" />
                    <span>Leave Match Completely</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowLeaveConfirmModal(false)}
                    className="w-full py-2 text-xs font-bold text-[var(--text-mute)] hover:text-[var(--text)] transition cursor-pointer"
                  >
                    Stay in Match
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
