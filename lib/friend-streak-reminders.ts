import { supabase } from "@/lib/supabase";
import { localParts, QUIET_START_MIN, type PushSubscriptionRow } from "@/lib/reminder-rules";
import { sendPushToRow, type PushPayload } from "@/lib/push-sender";
import { getEffectiveStreak, type FriendStreakRow } from "@/lib/friend-streaks";

/**
 * Scheduled peer-voice reminders for active Friend Streaks.
 * Called every 15 minutes by /api/push/cron alongside daily practice & league drop reminders.
 *
 * Cadence (per user's local timezone, respecting 22:00–08:00 quiet hours):
 * - Afternoon encouraging nudge: 14:00–17:30 local (at most 1 per day)
 * - Late-evening pressing nudge: 20:30–21:45 local (at most 1 per day)
 *
 * Guardrails:
 * - Only runs for mutually accepted (`status = 'active'`) Friend Streaks.
 * - Skips users who already completed any Fey activity today.
 * - Sends at most 1 Friend Streak push per user per window (prioritizing streaks where
 *   the partner already played today) so multiple Friend Streaks never stack pings.
 * - Never touches daily practice reminder back-off counters.
 */

const AFTERNOON_START_MIN = 14 * 60; // 14:00
const AFTERNOON_END_MIN = 17 * 60 + 30; // 17:30
const URGENT_START_MIN = 20 * 60 + 30; // 20:30
const URGENT_END_MIN = 21 * 60 + 45; // 21:45
const SEND_CONCURRENCY = 25;

export interface FriendStreakDispatchSummary {
  streaksScanned: number;
  planned: number;
  sent: number;
  expired: number;
  failed: number;
  preview?: Array<{ userId: string; window: "afternoon" | "urgent"; title: string; body: string }>;
}

interface PlannedFriendPush {
  streakId: string;
  side: "a" | "b";
  userId: string;
  todayLocal: string;
  window: "afternoon" | "urgent";
  priority: number;
  rows: PushSubscriptionRow[];
  payload: PushPayload;
  urgency: "normal" | "high";
}

function buildPeerCopy(opts: {
  window: "afternoon" | "urgent";
  partnerName: string;
  partnerPlayedToday: boolean;
  nextDay: number;
  targetDays: number;
  pairKey: string;
  todayLocal: string;
}): PushPayload {
  const { window, partnerName, partnerPlayedToday, nextDay, targetDays, pairKey, todayLocal } = opts;

  if (window === "urgent") {
    return partnerPlayedToday
      ? {
          title: `Don't leave ${partnerName} hanging`,
          body: `Under 3 hours left — ${partnerName} already played for Day ${nextDay}. Any quick game or sprint saves your streak!`,
          url: "/?calendar=friends",
          tag: `friend-streak-urgent-${pairKey}-${todayLocal}`,
          template: "friend_streak_urgent_partner_done",
          renotify: true,
        }
      : {
          title: `Last call for Day ${nextDay} with ${partnerName}`,
          body: `Almost midnight! Play a quick game or 90s sprint so your ${targetDays}-day streak stays alive.`,
          url: "/?calendar=friends",
          tag: `friend-streak-urgent-${pairKey}-${todayLocal}`,
          template: "friend_streak_urgent_both_open",
          renotify: true,
        };
  }

  return partnerPlayedToday
    ? {
        title: `${partnerName} is waiting on you`,
        body: `${partnerName} already showed up today. Jump in for a quick Trivia round or 90s sprint to lock in Day ${nextDay}.`,
        url: "/?calendar=friends",
        tag: `friend-streak-afternoon-${pairKey}-${todayLocal}`,
        template: "friend_streak_afternoon_partner_done",
        renotify: false,
      }
    : {
        title: `Day ${nextDay} with ${partnerName}`,
        body: `Your ${targetDays}-day streak with ${partnerName} is still open. Play any quick game or sprint to get it moving.`,
        url: "/?calendar=friends",
        tag: `friend-streak-afternoon-${pairKey}-${todayLocal}`,
        template: "friend_streak_afternoon_both_open",
        renotify: false,
      };
}

export async function dispatchScheduledFriendStreakReminders(
  subscriptionRows: PushSubscriptionRow[],
  now: Date,
  dryRun: boolean
): Promise<FriendStreakDispatchSummary> {
  const summary: FriendStreakDispatchSummary = {
    streaksScanned: 0,
    planned: 0,
    sent: 0,
    expired: 0,
    failed: 0,
  };

  if (!supabase || subscriptionRows.length === 0) return summary;

  // Group active subscriptions by user_id
  const subsByUser = new Map<string, PushSubscriptionRow[]>();
  for (const row of subscriptionRows) {
    const uid = (row.user_id || "").trim();
    if (!uid) continue;
    const list = subsByUser.get(uid) ?? [];
    list.push(row);
    subsByUser.set(uid, list);
  }
  if (subsByUser.size === 0) return summary;

  const { data: streaks, error } = await supabase
    .from("friend_streaks")
    .select("*")
    .eq("status", "active")
    .limit(500);

  if (error || !streaks || streaks.length === 0) {
    return summary;
  }

  summary.streaksScanned = streaks.length;

  // Pick at most 1 planned push per userId (highest priority wins)
  const bestByUser = new Map<string, PlannedFriendPush>();

  const considerSide = (streak: FriendStreakRow, side: "a" | "b") => {
    const userId = side === "a" ? streak.user_a_id : streak.user_b_id;
    const userSubs = subsByUser.get(userId);
    if (!userSubs || userSubs.length === 0) return;

    const tz = userSubs[0].timezone || "Africa/Lagos";
    const { date: todayLocal, minutes: localMin } = localParts(now, tz);
    if (localMin >= QUIET_START_MIN) return;

    const myLastDate = side === "a" ? streak.user_a_last_date : streak.user_b_last_date;
    if (myLastDate === todayLocal) return; // User already played today

    const partnerLastDate = side === "a" ? streak.user_b_last_date : streak.user_a_last_date;
    const partnerPlayedToday = partnerLastDate === todayLocal;
    const partnerName = (side === "a" ? streak.user_b_name : streak.user_a_name) || "your friend";

    const lastAuto = side === "a" ? streak.user_a_last_auto_push_date : streak.user_b_last_auto_push_date;
    const lastUrgent = side === "a" ? streak.user_a_last_urgent_push_date : streak.user_b_last_urgent_push_date;

    let window: "afternoon" | "urgent" | null = null;
    if (localMin >= URGENT_START_MIN && localMin <= URGENT_END_MIN && lastUrgent !== todayLocal) {
      window = "urgent";
    } else if (localMin >= AFTERNOON_START_MIN && localMin <= AFTERNOON_END_MIN && lastAuto !== todayLocal) {
      window = "afternoon";
    }

    if (!window) return;

    const effectiveStreak = getEffectiveStreak(streak, todayLocal);
    const nextDay = effectiveStreak + 1;
    const priority = (partnerPlayedToday ? 1000 : 0) + effectiveStreak;

    const existing = bestByUser.get(userId);
    if (existing && existing.priority >= priority) return;

    bestByUser.set(userId, {
      streakId: streak.id,
      side,
      userId,
      todayLocal,
      window,
      priority,
      rows: userSubs,
      payload: buildPeerCopy({
        window,
        partnerName,
        partnerPlayedToday,
        nextDay,
        targetDays: streak.target_days,
        pairKey: streak.pair_key,
        todayLocal,
      }),
      urgency: window === "urgent" ? "high" : "normal",
    });
  };

  for (const streak of streaks as FriendStreakRow[]) {
    considerSide(streak, "a");
    considerSide(streak, "b");
  }

  const planned = Array.from(bestByUser.values());
  summary.planned = planned.length;

  if (dryRun) {
    summary.preview = planned.map((p) => ({
      userId: p.userId,
      window: p.window,
      title: p.payload.title,
      body: p.payload.body,
    }));
    return summary;
  }

  for (let i = 0; i < planned.length; i += SEND_CONCURRENCY) {
    const batch = planned.slice(i, i + SEND_CONCURRENCY);
    await Promise.all(
      batch.map(async (item) => {
        let anySent = false;
        for (const row of item.rows) {
          const outcome = await sendPushToRow(row, item.payload, {
            ttlSeconds: item.window === "urgent" ? 2 * 3600 : 4 * 3600,
            urgency: item.urgency,
          });
          summary[outcome] += 1;
          if (outcome === "sent") anySent = true;
        }
        if (anySent) {
          const col =
            item.side === "a"
              ? item.window === "urgent"
                ? "user_a_last_urgent_push_date"
                : "user_a_last_auto_push_date"
              : item.window === "urgent"
              ? "user_b_last_urgent_push_date"
              : "user_b_last_auto_push_date";
          await supabase!
            .from("friend_streaks")
            .update({ [col]: item.todayLocal, updated_at: now.toISOString() })
            .eq("id", item.streakId);
        }
      })
    );
  }

  return summary;
}
