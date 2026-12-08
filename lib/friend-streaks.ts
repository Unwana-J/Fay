import { supabase } from "@/lib/supabase";
import { getPushEnabledUserIds } from "@/lib/push-sender";

export type FriendStreakTargetDays = 7 | 14 | 30;
export type FriendStreakStatus = "pending" | "active" | "completed" | "declined" | "ended";

export interface FriendStreakRow {
  id: string;
  pair_key: string;
  user_a_id: string;
  user_a_name: string;
  user_a_avatar: string | null;
  user_b_id: string;
  user_b_name: string;
  user_b_avatar: string | null;
  initiated_by: string;
  target_days: number;
  status: FriendStreakStatus;
  current_streak: number;
  longest_streak: number;
  user_a_last_date: string | null;
  user_b_last_date: string | null;
  last_completed_date: string | null;
  user_a_last_nudged_at: string | null;
  user_b_last_nudged_at: string | null;
  user_a_last_auto_push_date: string | null;
  user_a_last_urgent_push_date: string | null;
  user_b_last_auto_push_date: string | null;
  user_b_last_urgent_push_date: string | null;
  started_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface FriendStreakView {
  id: string;
  partnerId: string;
  partnerName: string;
  partnerAvatar: string;
  partnerPushReady: boolean;
  status: FriendStreakStatus;
  targetDays: number;
  currentStreak: number;
  longestStreak: number;
  iPlayedToday: boolean;
  partnerPlayedToday: boolean;
  isIncomingInvite: boolean;
  isOutgoingInvite: boolean;
  canNudge: boolean;
  nudgeCooldownHoursRemaining: number;
  startedAt: string | null;
}

export interface FriendContact {
  userId: string;
  username: string;
  avatar: string;
  sourceLabel: string;
  lastPlayedAt: string;
  pushReady: boolean;
}

export const MAX_ACTIVE_FRIEND_STREAKS = 5;
export const NUDGE_COOLDOWN_MS = 12 * 60 * 60 * 1000;

export function normalizeUserId(raw: unknown): string {
  if (typeof raw !== "string") return "";
  const cleaned = raw.trim().split("__ext_")[0].trim();
  if (!cleaned || cleaned === "anonymous" || cleaned === "local-scholar") return "";
  return cleaned;
}

export function makePairKey(userA: string, userB: string): string {
  const [first, second] = [userA.trim(), userB.trim()].sort();
  return `${first}__${second}`;
}

export function daysBetweenIso(fromIso: string, toIso: string): number {
  const a = new Date(`${fromIso}T00:00:00Z`).getTime();
  const b = new Date(`${toIso}T00:00:00Z`).getTime();
  if (!Number.isFinite(a) || !Number.isFinite(b)) return 999;
  return Math.round((b - a) / 86_400_000);
}

/**
 * Computes effective current streak for display: if last_completed_date is older
 * than yesterday, the shared streak has reset to 0 until both complete today.
 */
export function getEffectiveStreak(row: FriendStreakRow, todayIso: string): number {
  if (row.status === "completed") return row.current_streak;
  if (!row.last_completed_date || row.current_streak <= 0) return 0;
  const gap = daysBetweenIso(row.last_completed_date, todayIso);
  if (gap <= 1) return row.current_streak;
  return 0;
}

export function toFriendStreakView(
  row: FriendStreakRow,
  viewerId: string,
  todayIso: string,
  pushReadySet: Set<string>
): FriendStreakView {
  const isUserA = row.user_a_id === viewerId;
  const partnerId = isUserA ? row.user_b_id : row.user_a_id;
  const partnerName = (isUserA ? row.user_b_name : row.user_a_name) || "Friend";
  const partnerAvatar = (isUserA ? row.user_b_avatar : row.user_a_avatar) || "/avatars/avatar-scholar.svg";
  const myLastDate = isUserA ? row.user_a_last_date : row.user_b_last_date;
  const partnerLastDate = isUserA ? row.user_b_last_date : row.user_a_last_date;
  const myLastNudgedAt = isUserA ? row.user_a_last_nudged_at : row.user_b_last_nudged_at;

  const iPlayedToday = myLastDate === todayIso;
  const partnerPlayedToday = partnerLastDate === todayIso;
  const partnerPushReady = pushReadySet.has(partnerId);

  let nudgeCooldownHoursRemaining = 0;
  if (myLastNudgedAt) {
    const elapsed = Date.now() - new Date(myLastNudgedAt).getTime();
    if (elapsed < NUDGE_COOLDOWN_MS) {
      nudgeCooldownHoursRemaining = Math.ceil((NUDGE_COOLDOWN_MS - elapsed) / 3_600_000);
    }
  }

  const canNudge =
    row.status === "active" &&
    !partnerPlayedToday &&
    partnerPushReady &&
    nudgeCooldownHoursRemaining === 0;

  return {
    id: row.id,
    partnerId,
    partnerName,
    partnerAvatar,
    partnerPushReady,
    status: row.status,
    targetDays: row.target_days,
    currentStreak: getEffectiveStreak(row, todayIso),
    longestStreak: row.longest_streak,
    iPlayedToday,
    partnerPlayedToday,
    isIncomingInvite: row.status === "pending" && row.initiated_by !== viewerId,
    isOutgoingInvite: row.status === "pending" && row.initiated_by === viewerId,
    canNudge,
    nudgeCooldownHoursRemaining,
    startedAt: row.started_at,
  };
}

export interface ActivityUpdateResult {
  patch: Partial<FriendStreakRow>;
  changed: boolean;
  dayJustCompleted: boolean;
  actorFirstToday: boolean;
  newStreak: number;
  reachedTarget: boolean;
  partnerId: string;
  actorName: string;
}

export function recomputeStreakAfterActivity(
  row: FriendStreakRow,
  actorId: string,
  localDate: string
): ActivityUpdateResult {
  const isUserA = row.user_a_id === actorId;
  const partnerId = isUserA ? row.user_b_id : row.user_a_id;
  const actorName = (isUserA ? row.user_a_name : row.user_b_name) || "Your friend";
  const myPriorDate = isUserA ? row.user_a_last_date : row.user_b_last_date;
  const partnerDate = isUserA ? row.user_b_last_date : row.user_a_last_date;

  if (myPriorDate === localDate) {
    return {
      patch: {},
      changed: false,
      dayJustCompleted: false,
      actorFirstToday: false,
      newStreak: getEffectiveStreak(row, localDate),
      reachedTarget: false,
      partnerId,
      actorName,
    };
  }

  const patch: Partial<FriendStreakRow> = {
    updated_at: new Date().toISOString(),
  };

  if (isUserA) {
    patch.user_a_last_date = localDate;
  } else {
    patch.user_b_last_date = localDate;
  }

  let dayJustCompleted = false;
  let newStreak = getEffectiveStreak(row, localDate);
  let reachedTarget = false;

  if (partnerDate === localDate && row.last_completed_date !== localDate) {
    const gap = row.last_completed_date ? daysBetweenIso(row.last_completed_date, localDate) : 999;
    newStreak = gap === 1 ? row.current_streak + 1 : 1;
    patch.current_streak = newStreak;
    patch.longest_streak = Math.max(row.longest_streak, newStreak);
    patch.last_completed_date = localDate;
    dayJustCompleted = true;

    if (newStreak >= row.target_days) {
      reachedTarget = true;
    }
  }

  return {
    patch,
    changed: true,
    dayJustCompleted,
    actorFirstToday: !dayJustCompleted && partnerDate !== localDate,
    newStreak,
    reachedTarget,
    partnerId,
    actorName,
  };
}

interface RawContactCandidate {
  userId: string;
  username: string;
  avatar: string;
  sourceLabel: string;
  lastPlayedAt: string;
}

/**
 * Automatically derives contacts from people the user has played games or
 * shared Classrooms with across Trivia Leagues, Quant Leagues, 1v1 Trivia,
 * and Classrooms. Enriches with user_profiles & Web Push readiness.
 */
export async function deriveRecentContacts(userId: string): Promise<FriendContact[]> {
  if (!supabase) return [];
  const cleanMe = normalizeUserId(userId);
  if (!cleanMe) return [];

  const byId = new Map<string, RawContactCandidate>();

  const recordCandidate = (c: RawContactCandidate) => {
    const id = normalizeUserId(c.userId);
    if (!id || id === cleanMe) return;
    const existing = byId.get(id);
    if (!existing) {
      byId.set(id, { ...c, userId: id });
      return;
    }
    const existingTs = new Date(existing.lastPlayedAt).getTime() || 0;
    const nextTs = new Date(c.lastPlayedAt).getTime() || 0;
    if (nextTs > existingTs) {
      byId.set(id, {
        ...existing,
        username: c.username && c.username !== "Scholar" ? c.username : existing.username,
        avatar: c.avatar || existing.avatar,
        sourceLabel: c.sourceLabel,
        lastPlayedAt: c.lastPlayedAt,
      });
    }
  };

  await Promise.all([
    // 1. Trivia Leagues (league_scores)
    (async () => {
      try {
        const { data: myRows } = await supabase
          .from("league_scores")
          .select("league_code")
          .eq("user_id", cleanMe)
          .limit(50);

        const codes = Array.from(
          new Set((myRows || []).map((r: { league_code?: string }) => r.league_code).filter(Boolean))
        ) as string[];

        if (codes.length === 0) return;

        const { data: peerRows } = await supabase
          .from("league_scores")
          .select("user_id, username, created_at")
          .in("league_code", codes.slice(0, 30))
          .order("created_at", { ascending: false })
          .limit(200);

        for (const r of (peerRows || []) as Array<{ user_id?: string; username?: string; created_at?: string }>) {
          recordCandidate({
            userId: r.user_id || "",
            username: r.username || "Scholar",
            avatar: "/avatars/avatar-scholar.svg",
            sourceLabel: "Naija Trivia League",
            lastPlayedAt: r.created_at || new Date(0).toISOString(),
          });
        }
      } catch {
        /* ignore missing table */
      }
    })(),

    // 2. Quant Leagues (mathletics_scores)
    (async () => {
      try {
        const { data: myRows } = await supabase
          .from("mathletics_scores")
          .select("league_code")
          .eq("user_id", cleanMe)
          .limit(50);

        const codes = Array.from(
          new Set((myRows || []).map((r: { league_code?: string }) => r.league_code).filter(Boolean))
        ) as string[];

        if (codes.length === 0) return;

        const { data: peerRows } = await supabase
          .from("mathletics_scores")
          .select("user_id, username, created_at")
          .in("league_code", codes.slice(0, 30))
          .order("created_at", { ascending: false })
          .limit(200);

        for (const r of (peerRows || []) as Array<{ user_id?: string; username?: string; created_at?: string }>) {
          recordCandidate({
            userId: r.user_id || "",
            username: r.username || "Scholar",
            avatar: "/avatars/avatar-scholar.svg",
            sourceLabel: "Quant League",
            lastPlayedAt: r.created_at || new Date(0).toISOString(),
          });
        }
      } catch {
        /* ignore missing table */
      }
    })(),

    // 3. 1v1 Trivia Challenges (trivia_scores)
    (async () => {
      try {
        const { data: myRows } = await supabase
          .from("trivia_scores")
          .select("challenge_id")
          .eq("user_id", cleanMe)
          .not("challenge_id", "is", null)
          .limit(50);

        const challengeIds = Array.from(
          new Set((myRows || []).map((r: { challenge_id?: string | null }) => r.challenge_id).filter(Boolean))
        ) as string[];

        if (challengeIds.length === 0) return;

        const { data: peerRows } = await supabase
          .from("trivia_scores")
          .select("user_id, username, created_at")
          .in("challenge_id", challengeIds.slice(0, 30))
          .order("created_at", { ascending: false })
          .limit(150);

        for (const r of (peerRows || []) as Array<{ user_id?: string; username?: string; created_at?: string }>) {
          recordCandidate({
            userId: r.user_id || "",
            username: r.username || "Scholar",
            avatar: "/avatars/avatar-scholar.svg",
            sourceLabel: "Trivia Challenge",
            lastPlayedAt: r.created_at || new Date(0).toISOString(),
          });
        }
      } catch {
        /* ignore */
      }
    })(),

    // 4. Classrooms
    (async () => {
      try {
        const { data: rooms } = await supabase
          .from("classrooms")
          .select("host_id, members, created_at")
          .order("created_at", { ascending: false })
          .limit(80);

        for (const room of (rooms || []) as Array<{
          host_id?: string;
          members?: Array<{ userId?: string; username?: string; avatar?: string; joinedAt?: string }>;
          created_at?: string;
        }>) {
          const members = Array.isArray(room.members) ? room.members : [];
          const iAmInRoom =
            normalizeUserId(room.host_id) === cleanMe ||
            members.some((m) => normalizeUserId(m.userId) === cleanMe);
          if (!iAmInRoom) continue;

          for (const m of members) {
            recordCandidate({
              userId: m.userId || "",
              username: m.username || "Scholar",
              avatar: m.avatar || "/avatars/avatar-scholar.svg",
              sourceLabel: "Classroom",
              lastPlayedAt: m.joinedAt || room.created_at || new Date(0).toISOString(),
            });
          }
        }
      } catch {
        /* ignore */
      }
    })(),
  ]);

  const candidates = Array.from(byId.values());
  if (candidates.length === 0) return [];

  const candidateIds = candidates.map((c) => c.userId);

  // Enrich with user_profiles & Web Push readiness in parallel
  const [profileRes, pushEnabledIds] = await Promise.all([
    (async () => {
      try {
        const { data } = await supabase
          .from("user_profiles")
          .select("id, username, avatar")
          .in("id", candidateIds.slice(0, 60));
        return (data || []) as Array<{ id: string; username?: string | null; avatar?: string | null }>;
      } catch {
        return [];
      }
    })(),
    getPushEnabledUserIds(candidateIds),
  ]);

  const profileMap = new Map(profileRes.map((p) => [p.id, p]));
  const pushSet = new Set(pushEnabledIds);

  const enriched: FriendContact[] = candidates.map((c) => {
    const prof = profileMap.get(c.userId);
    return {
      userId: c.userId,
      username: (prof?.username && prof.username.trim()) || c.username || "Scholar",
      avatar: (prof?.avatar && prof.avatar.trim()) || c.avatar || "/avatars/avatar-scholar.svg",
      sourceLabel: c.sourceLabel,
      lastPlayedAt: c.lastPlayedAt,
      pushReady: pushSet.has(c.userId),
    };
  });

  // Sort: push-ready friends first, then most recently played with
  enriched.sort((a, b) => {
    if (a.pushReady !== b.pushReady) return a.pushReady ? -1 : 1;
    return (new Date(b.lastPlayedAt).getTime() || 0) - (new Date(a.lastPlayedAt).getTime() || 0);
  });

  return enriched.slice(0, 30);
}
