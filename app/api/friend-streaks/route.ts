import { NextRequest, NextResponse, after } from "next/server";
import { supabase } from "@/lib/supabase";
import { checkRateLimit, getClientIp } from "@/lib/security-guard";
import { getPushEnabledUserIds, sendSocialPushToUsers } from "@/lib/push-sender";
import {
  deriveRecentContacts,
  makePairKey,
  MAX_ACTIVE_FRIEND_STREAKS,
  normalizeUserId,
  NUDGE_COOLDOWN_MS,
  recomputeStreakAfterActivity,
  toFriendStreakView,
  type FriendStreakRow,
  type FriendStreakTargetDays,
} from "@/lib/friend-streaks";
import { todayStr } from "@/lib/utils";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const TABLE = "friend_streaks";

function isMissingTableError(err: { code?: string; message?: string } | null): boolean {
  if (!err) return false;
  return err.code === "42P01" || /relation .*friend_streaks.* does not exist/i.test(err.message || "");
}

function validTargetDays(val: unknown): FriendStreakTargetDays {
  if (val === 7 || val === 14 || val === 30) return val;
  return 30;
}

function validIsoDate(val: unknown): string {
  if (typeof val === "string" && /^\d{4}-\d{2}-\d{2}$/.test(val)) return val;
  return todayStr();
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const userId = normalizeUserId(searchParams.get("userId"));
  const today = validIsoDate(searchParams.get("today"));

  if (!userId) {
    return NextResponse.json({ streaks: [], contacts: [], myPushReady: false });
  }
  if (!supabase) {
    return NextResponse.json({ streaks: [], contacts: [], myPushReady: false, storageUnavailable: true });
  }

  try {
    const [streaksRes, contacts, myPushIds] = await Promise.all([
      supabase
        .from(TABLE)
        .select("*")
        .or(`user_a_id.eq.${userId},user_b_id.eq.${userId}`)
        .in("status", ["pending", "active", "completed"])
        .order("updated_at", { ascending: false })
        .limit(20),
      deriveRecentContacts(userId),
      getPushEnabledUserIds([userId]),
    ]);

    if (streaksRes.error) {
      if (isMissingTableError(streaksRes.error)) {
        return NextResponse.json({
          streaks: [],
          contacts,
          myPushReady: myPushIds.includes(userId),
          tableMissing: true,
        });
      }
      return NextResponse.json({ error: streaksRes.error.message }, { status: 500 });
    }

    const rows = (streaksRes.data || []) as FriendStreakRow[];
    const partnerIds = rows.map((r) => (r.user_a_id === userId ? r.user_b_id : r.user_a_id));
    const partnerPushIds = await getPushEnabledUserIds(partnerIds);
    const pushReadySet = new Set(partnerPushIds);

    const streaks = rows.map((r) => toFriendStreakView(r, userId, today, pushReadySet));
    const occupiedPartnerIds = new Set(
      rows
        .filter((r) => r.status === "pending" || r.status === "active")
        .map((r) => (r.user_a_id === userId ? r.user_b_id : r.user_a_id))
    );

    const availableContacts = contacts.filter((c) => !occupiedPartnerIds.has(c.userId));

    return NextResponse.json({
      streaks,
      contacts: availableContacts,
      myPushReady: myPushIds.includes(userId),
    });
  } catch (err) {
    console.error("[friend-streaks GET]", err);
    return NextResponse.json({ error: "Could not load friend streaks." }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const ip = getClientIp(req);
  if (!checkRateLimit(`friend-streaks:${ip}`, 30, 60).allowed) {
    return NextResponse.json({ error: "Too many requests." }, { status: 429 });
  }
  if (!supabase) {
    return NextResponse.json({ error: "Storage not configured." }, { status: 503 });
  }

  const body = await req.json().catch(() => null);
  const action = typeof body?.action === "string" ? body.action : "";
  const userId = normalizeUserId(body?.userId);
  if (!userId) {
    return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  }

  const today = validIsoDate(body?.today);

  // ─── 1. INVITE ──────────────────────────────────────────────────────────────
  if (action === "invite") {
    const partnerId = normalizeUserId(body?.partnerId);
    const myName = (typeof body?.username === "string" && body.username.trim().slice(0, 48)) || "Your friend";
    const myAvatar = (typeof body?.avatar === "string" && body.avatar.trim().slice(0, 256)) || "/avatars/avatar-scholar.svg";
    const partnerName = (typeof body?.partnerName === "string" && body.partnerName.trim().slice(0, 48)) || "Friend";
    const partnerAvatar = (typeof body?.partnerAvatar === "string" && body.partnerAvatar.trim().slice(0, 256)) || "/avatars/avatar-scholar.svg";
    const targetDays = validTargetDays(body?.targetDays);

    if (!partnerId || partnerId === userId) {
      return NextResponse.json({ error: "Choose a valid friend." }, { status: 400 });
    }

    // Enforce cap of 5 active + pending Friend Streaks per user
    const { data: existingMine, error: countErr } = await supabase
      .from(TABLE)
      .select("id, pair_key, status")
      .or(`user_a_id.eq.${userId},user_b_id.eq.${userId}`)
      .in("status", ["pending", "active"]);

    if (countErr) {
      if (isMissingTableError(countErr)) {
        return NextResponse.json({ error: "Friend Streaks table is not migrated yet." }, { status: 503 });
      }
      return NextResponse.json({ error: countErr.message }, { status: 500 });
    }

    const pairKey = makePairKey(userId, partnerId);
    const alreadyForPair = (existingMine || []).find((r: { pair_key: string }) => r.pair_key === pairKey);
    if (!alreadyForPair && (existingMine || []).length >= MAX_ACTIVE_FRIEND_STREAKS) {
      return NextResponse.json(
        { error: `You can have up to ${MAX_ACTIVE_FRIEND_STREAKS} active Friend Streaks at a time.` },
        { status: 400 }
      );
    }

    const [aId, bId] = [userId, partnerId].sort();
    const isMeA = aId === userId;

    const payload = {
      pair_key: pairKey,
      user_a_id: aId,
      user_a_name: isMeA ? myName : partnerName,
      user_a_avatar: isMeA ? myAvatar : partnerAvatar,
      user_b_id: bId,
      user_b_name: isMeA ? partnerName : myName,
      user_b_avatar: isMeA ? partnerAvatar : myAvatar,
      initiated_by: userId,
      target_days: targetDays,
      status: "pending",
      current_streak: 0,
      user_a_last_date: null,
      user_b_last_date: null,
      last_completed_date: null,
      started_at: null,
      updated_at: new Date().toISOString(),
    };

    const { data, error } = await supabase
      .from(TABLE)
      .upsert(payload, { onConflict: "pair_key" })
      .select("*")
      .single();

    if (error || !data) {
      return NextResponse.json({ error: error?.message || "Could not send invite." }, { status: 500 });
    }

    after(async () => {
      await sendSocialPushToUsers([partnerId], {
        title: `${myName} invited you to a ${targetDays}-day streak`,
        body: "Tap to accept in Fey. Any quick sprint or game counts each day.",
        url: "/?calendar=friends",
        tag: `friend-streak-invite-${pairKey}`,
        template: "social_friend_streak_invite",
        renotify: true,
      }, { excludeUserId: userId, urgency: "high", respectQuietHours: false });
    });

    const pushIds = await getPushEnabledUserIds([partnerId]);
    return NextResponse.json({
      streak: toFriendStreakView(data as FriendStreakRow, userId, today, new Set(pushIds)),
    });
  }

  // ─── 2. ACCEPT ──────────────────────────────────────────────────────────────
  if (action === "accept") {
    const streakId = typeof body?.streakId === "string" ? body.streakId : "";
    if (!streakId) return NextResponse.json({ error: "Missing streakId." }, { status: 400 });

    const { data: row, error: fetchErr } = await supabase
      .from(TABLE)
      .select("*")
      .eq("id", streakId)
      .single();

    if (fetchErr || !row) return NextResponse.json({ error: "Invite not found." }, { status: 404 });
    const typed = row as FriendStreakRow;

    const isParticipant = typed.user_a_id === userId || typed.user_b_id === userId;
    if (!isParticipant || typed.initiated_by === userId || typed.status !== "pending") {
      return NextResponse.json({ error: "Cannot accept this invite." }, { status: 403 });
    }

    const nowIso = new Date().toISOString();
    const { data: updated, error: updErr } = await supabase
      .from(TABLE)
      .update({
        status: "active",
        started_at: nowIso,
        updated_at: nowIso,
      })
      .eq("id", streakId)
      .select("*")
      .single();

    if (updErr || !updated) return NextResponse.json({ error: "Could not accept invite." }, { status: 500 });

    const isMeA = typed.user_a_id === userId;
    const myName = (isMeA ? typed.user_a_name : typed.user_b_name) || "Your friend";
    const partnerId = isMeA ? typed.user_b_id : typed.user_a_id;

    after(async () => {
      await sendSocialPushToUsers([partnerId], {
        title: `${myName} accepted your ${typed.target_days}-day streak`,
        body: "You're officially on! Finish any Fey sprint or game today to lock in Day 1.",
        url: "/?calendar=friends",
        tag: `friend-streak-accept-${typed.pair_key}`,
        template: "social_friend_streak_accept",
        renotify: true,
      }, { excludeUserId: userId, urgency: "high", respectQuietHours: false });
    });

    const pushIds = await getPushEnabledUserIds([partnerId]);
    return NextResponse.json({
      streak: toFriendStreakView(updated as FriendStreakRow, userId, today, new Set(pushIds)),
    });
  }

  // ─── 3. DECLINE / END ───────────────────────────────────────────────────────
  if (action === "decline" || action === "end") {
    const streakId = typeof body?.streakId === "string" ? body.streakId : "";
    if (!streakId) return NextResponse.json({ error: "Missing streakId." }, { status: 400 });

    const { data: row } = await supabase.from(TABLE).select("*").eq("id", streakId).single();
    if (!row) return NextResponse.json({ error: "Not found." }, { status: 404 });
    const typed = row as FriendStreakRow;
    if (typed.user_a_id !== userId && typed.user_b_id !== userId) {
      return NextResponse.json({ error: "Forbidden." }, { status: 403 });
    }

    const nextStatus = action === "decline" ? "declined" : "ended";
    const { error } = await supabase
      .from(TABLE)
      .update({ status: nextStatus, updated_at: new Date().toISOString() })
      .eq("id", streakId);

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true });
  }

  // ─── 4. NUDGE ───────────────────────────────────────────────────────────────
  if (action === "nudge") {
    const streakId = typeof body?.streakId === "string" ? body.streakId : "";
    if (!streakId) return NextResponse.json({ error: "Missing streakId." }, { status: 400 });

    const { data: row } = await supabase.from(TABLE).select("*").eq("id", streakId).single();
    if (!row) return NextResponse.json({ error: "Friend streak not found." }, { status: 404 });
    const typed = row as FriendStreakRow;
    if ((typed.user_a_id !== userId && typed.user_b_id !== userId) || typed.status !== "active") {
      return NextResponse.json({ error: "Streak is not active." }, { status: 400 });
    }

    const isMeA = typed.user_a_id === userId;
    const partnerId = isMeA ? typed.user_b_id : typed.user_a_id;
    const myName = (isMeA ? typed.user_a_name : typed.user_b_name) || "Your friend";
    const partnerDate = isMeA ? typed.user_b_last_date : typed.user_a_last_date;
    const myLastNudged = isMeA ? typed.user_a_last_nudged_at : typed.user_b_last_nudged_at;

    if (partnerDate === today) {
      return NextResponse.json({ error: "Your friend already played today!" }, { status: 400 });
    }
    if (myLastNudged && Date.now() - new Date(myLastNudged).getTime() < NUDGE_COOLDOWN_MS) {
      return NextResponse.json({ error: "You already nudged them recently." }, { status: 429 });
    }

    const nowIso = new Date().toISOString();
    const updatePatch = isMeA
      ? { user_a_last_nudged_at: nowIso, updated_at: nowIso }
      : { user_b_last_nudged_at: nowIso, updated_at: nowIso };

    await supabase.from(TABLE).update(updatePatch).eq("id", streakId);

    const nextDay = typed.current_streak + 1;
    const myPlayedToday = (isMeA ? typed.user_a_last_date : typed.user_b_last_date) === today;
    const nudgeBody = myPlayedToday
      ? `I already played today — jump in for a quick game or 90s sprint so we lock in Day ${nextDay}!`
      : `Don't forget our ${typed.target_days}-day streak! A quick game or 90s sprint keeps Day ${nextDay} alive.`;

    const result = await sendSocialPushToUsers([partnerId], {
      title: `${myName} nudged you`,
      body: nudgeBody,
      url: "/?calendar=friends",
      tag: `friend-streak-nudge-${typed.pair_key}`,
      template: "social_friend_streak_nudge",
      renotify: true,
    }, { excludeUserId: userId, urgency: "high", respectQuietHours: false });

    return NextResponse.json({
      ok: true,
      delivered: result.sent > 0,
      quietSkipped: result.quietSkipped > 0,
    });
  }

  // ─── 5. CHECKIN (automatic on any Fey activity) ─────────────────────────────
  if (action === "checkin") {
    const { data: rows, error } = await supabase
      .from(TABLE)
      .select("*")
      .eq("status", "active")
      .or(`user_a_id.eq.${userId},user_b_id.eq.${userId}`);

    if (error || !rows || rows.length === 0) {
      return NextResponse.json({ updated: 0 });
    }

    let updatedCount = 0;
    const notifications: Array<{ partnerId: string; title: string; body: string; tag: string; template: string }> = [];

    for (const row of rows as FriendStreakRow[]) {
      const calc = recomputeStreakAfterActivity(row, userId, today);
      if (!calc.changed) continue;

      const { error: updErr } = await supabase.from(TABLE).update(calc.patch).eq("id", row.id);
      if (updErr) continue;

      updatedCount += 1;
      const nextDay = calc.newStreak + 1;

      if (calc.actorFirstToday) {
        notifications.push({
          partnerId: calc.partnerId,
          title: `${calc.actorName} already played today`,
          body: `Your turn! Finish any quick game or 90s sprint to lock in Day ${nextDay} of your ${row.target_days}-day streak.`,
          tag: `friend-streak-turn-${row.pair_key}-${today}`,
          template: "social_friend_streak_turn",
        });
      } else if (calc.dayJustCompleted) {
        notifications.push({
          partnerId: calc.partnerId,
          title: calc.reachedTarget
            ? `${row.target_days}-day streak completed with ${calc.actorName}`
            : `Day ${calc.newStreak} locked in with ${calc.actorName}`,
          body: calc.reachedTarget
            ? `You both hit your ${row.target_days}-day goal! Keep the momentum going.`
            : `Both of you showed up today. See you tomorrow for Day ${calc.newStreak + 1}.`,
          tag: `friend-streak-locked-${row.pair_key}-${today}`,
          template: "social_friend_streak_locked",
        });
      }
    }

    if (notifications.length > 0) {
      after(async () => {
        await Promise.all(
          notifications.map((n) =>
            sendSocialPushToUsers([n.partnerId], {
              title: n.title,
              body: n.body,
              url: "/?calendar=friends",
              tag: n.tag,
              template: n.template,
              renotify: true,
            }, { excludeUserId: userId })
          )
        );
      });
    }

    return NextResponse.json({ updated: updatedCount });
  }

  return NextResponse.json({ error: "Unknown action." }, { status: 400 });
}
