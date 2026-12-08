"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { BellRing, Check, Flame, Loader2, Share, SquarePlus, X } from "lucide-react";
import { useAppStore } from "@/store/useAppStore";
import { todayStr } from "@/lib/utils";
import { analytics } from "@/lib/analytics";
import {
  getPushEnvironment,
  getStoredPushEndpoint,
  setPromptState,
  subscribeToReminders,
  suggestedReminderMinutes,
  type PushEnvironment,
} from "@/lib/push-notifications";
import type { FriendContact, FriendStreakTargetDays } from "@/lib/friend-streaks";
import UserAvatar from "@/components/ui/UserAvatar";
import ReminderOptInCard, { type ReminderPromptContext } from "@/components/notifications/ReminderOptInCard";

const SNOOZE_KEY = "fey:friend-streak-nudge-snooze";
const SNOOZE_MS = 7 * 24 * 60 * 60 * 1000;
const TARGET_OPTIONS: FriendStreakTargetDays[] = [7, 14, 30];

type ModalPhase = "checking" | "fallback" | "ask" | "working" | "done" | "closed";

function isSnoozed(): boolean {
  try {
    const raw = localStorage.getItem(SNOOZE_KEY);
    if (!raw) return false;
    const at = Number(raw);
    return Number.isFinite(at) && Date.now() - at < SNOOZE_MS;
  } catch {
    return false;
  }
}

function recordSnooze() {
  try {
    localStorage.setItem(SNOOZE_KEY, String(Date.now()));
  } catch {
    /* ignore */
  }
}

/**
 * Post-game social nudge shown after finishing a Trivia League, Quant League,
 * Trivia Challenge, or Classroom session with friends.
 *
 * - Picks a friend the user just played with (who isn't already in a Friend Streak).
 * - Bundles 1-tap notification opt-in right into the "Start streak" tap on Android/Desktop,
 *   and guides iPhone browser users to Add to Home Screen without blocking streak creation.
 * - Auto-directs to `/?calendar=friends` so they see their new Friend Streak live.
 * - Falls back cleanly to `<ReminderOptInCard />` when no eligible friend is available,
 *   so two modals never stack.
 */
export default function PostGameFriendStreakModal({
  preferredSource,
  fallbackReminder,
}: {
  /** Keyword to prioritize friends from the game just played (e.g. "Trivia", "Quant", "Classroom"). */
  preferredSource?: string;
  /** Optional fallback solo reminder prompt if this modal doesn't open. */
  fallbackReminder?: {
    userId: string;
    streak: number;
    categories?: string[];
    context: ReminderPromptContext;
  };
}) {
  const router = useRouter();
  const authUserId = useAppStore((s) => s.authUserId);
  const profile = useAppStore((s) => s.profile);
  const streakCurrent = useAppStore((s) => s.streak.current);
  const enabledCategories = useAppStore((s) => s.settings.enabledCategories);
  const favoriteCategories = useAppStore((s) => s.settings.favoriteCategories);

  const [phase, setPhase] = useState<ModalPhase>("checking");
  const [contacts, setContacts] = useState<FriendContact[]>([]);
  const [selectedId, setSelectedId] = useState<string>("");
  const [targetDays, setTargetDays] = useState<FriendStreakTargetDays>(7);
  const [env, setEnv] = useState<PushEnvironment>("unsupported");
  const [needsPushOptIn, setNeedsPushOptIn] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    let openTimer: ReturnType<typeof setTimeout> | null = null;

    const detected = getPushEnvironment();
    const shouldAskPush =
      detected === "supported" &&
      typeof Notification !== "undefined" &&
      (Notification.permission === "default" ||
        (Notification.permission === "granted" && !getStoredPushEndpoint()));

    if (!authUserId || isSnoozed()) {
      const t = setTimeout(() => {
        if (!cancelled) setPhase("fallback");
      }, 0);
      return () => {
        cancelled = true;
        clearTimeout(t);
      };
    }

    fetch(
      `/api/friend-streaks?userId=${encodeURIComponent(authUserId)}&today=${encodeURIComponent(todayStr())}`
    )
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (cancelled) return;
        const rawContacts = Array.isArray(json?.contacts) ? (json.contacts as FriendContact[]) : [];
        if (rawContacts.length === 0) {
          setPhase("fallback");
          return;
        }

        // Prioritize contacts from the game the user just played, then push-enabled friends
        const sourceHint = (preferredSource || "").toLowerCase();
        const sorted = [...rawContacts].sort((a, b) => {
          const aMatch = sourceHint && a.sourceLabel.toLowerCase().includes(sourceHint) ? 1 : 0;
          const bMatch = sourceHint && b.sourceLabel.toLowerCase().includes(sourceHint) ? 1 : 0;
          if (aMatch !== bMatch) return bMatch - aMatch;
          if (a.pushReady !== b.pushReady) return a.pushReady ? -1 : 1;
          return 0;
        });

        const top = sorted.slice(0, 4);
        setEnv(detected);
        setNeedsPushOptIn(shouldAskPush);
        setContacts(top);
        setSelectedId(top[0].userId);

        openTimer = setTimeout(() => {
          if (cancelled) return;
          setPhase("ask");
          analytics.track("friend_streak_postgame_prompt_shown", {
            source: preferredSource || "game",
            eligibleCount: rawContacts.length,
            needsPushOptIn: shouldAskPush,
            env: detected,
          });
        }, 1000);
      })
      .catch(() => {
        if (!cancelled) setPhase("fallback");
      });

    return () => {
      cancelled = true;
      if (openTimer) clearTimeout(openTimer);
    };
  }, [authUserId, preferredSource]);

  const selectedFriend = contacts.find((c) => c.userId === selectedId) ?? contacts[0] ?? null;

  // Auto-redirect to Friend Streaks setup page when both sides are ready
  useEffect(() => {
    if (phase !== "done" || !selectedFriend) return;
    const needsFollowUp = env === "ios-needs-install" || !selectedFriend.pushReady;
    if (needsFollowUp) return;

    const timer = setTimeout(() => {
      router.push("/?calendar=friends");
    }, 1700);
    return () => clearTimeout(timer);
  }, [phase, env, selectedFriend, router]);

  if (phase === "fallback") {
    return fallbackReminder ? (
      <ReminderOptInCard
        context={fallbackReminder.context}
        userId={fallbackReminder.userId}
        streak={fallbackReminder.streak}
        categories={fallbackReminder.categories}
      />
    ) : null;
  }

  const handleDismiss = () => {
    if (phase === "working") return;
    if (phase === "ask") {
      recordSnooze();
      analytics.track("friend_streak_postgame_prompt_dismissed", {
        source: preferredSource || "game",
      });
    }
    setPhase("closed");
  };

  const handleStartStreak = async () => {
    if (!authUserId || !selectedFriend || phase === "working") return;
    setPhase("working");
    setErrorMsg(null);

    try {
      // 1. Bundle 1-tap notification opt-in right inside the user tap on supported browsers
      if (needsPushOptIn) {
        const reminderMinutes = suggestedReminderMinutes();
        const categories = favoriteCategories?.length ? favoriteCategories : enabledCategories;
        const pushRes = await subscribeToReminders({
          userId: authUserId,
          reminderMinutes,
          streak: streakCurrent,
          categories,
        });
        if (pushRes.ok) {
          setPromptState({ status: "accepted", at: Date.now(), reminderMinutes });
          setNeedsPushOptIn(false);
          analytics.track("reminder_opt_in", {
            stored: pushRes.stored,
            reminderMinutes,
            streak: streakCurrent,
            presentation: "friend_streak_postgame",
          });
        }
      }

      // 2. Send the Friend Streak invite (triggers immediate high-urgency push on the server)
      const res = await fetch("/api/friend-streaks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "invite",
          userId: authUserId,
          username: profile.username || "Scholar",
          avatar: profile.avatar || "/avatars/avatar-scholar.svg",
          partnerId: selectedFriend.userId,
          partnerName: selectedFriend.username,
          partnerAvatar: selectedFriend.avatar,
          targetDays,
          today: todayStr(),
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorMsg(json?.error || "Could not send invite right now.");
        setPhase("ask");
        return;
      }

      analytics.track("friend_streak_postgame_invited", {
        source: preferredSource || "game",
        targetDays,
        partnerPushReady: selectedFriend.pushReady,
      });
      setPhase("done");
    } catch {
      setErrorMsg("Network error. Please try again.");
      setPhase("ask");
    }
  };

  const handleOpenFriendStreaks = () => {
    setPhase("closed");
    router.push("/?calendar=friends");
  };

  const whatsappUrl = selectedFriend
    ? `https://wa.me/?text=${encodeURIComponent(
        `I just invited you to a ${targetDays}-day Friend Streak on Fey! Open Fey to accept and let's keep it going: https://fey.lokinlabs.com.ng/?calendar=friends`
      )}`
    : "#";

  const isOpen = (phase === "ask" || phase === "working" || phase === "done") && Boolean(selectedFriend);

  return (
    <AnimatePresence>
      {isOpen && selectedFriend && (
        <motion.div
          key="postgame-friend-streak-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/45 backdrop-blur-[2px]"
          onClick={handleDismiss}
          role="dialog"
          aria-modal="true"
          aria-labelledby="fey-postgame-streak-title"
        >
          <motion.div
            key="postgame-friend-streak-dialog"
            initial={{ opacity: 0, scale: 0.95, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl border border-t-4 p-5 sm:p-6 shadow-xl text-left"
            style={{
              background: "var(--bg-card)",
              borderColor: "var(--border)",
              borderTopColor: "var(--terra)",
            }}
          >
            <div className="flex items-start justify-between gap-3 mb-4">
              <div className="flex items-center gap-2">
                <Flame size={16} className="text-[var(--gold)] shrink-0" />
                <span
                  className="text-[10px] font-mono font-bold uppercase tracking-widest"
                  style={{ color: "var(--olive-text)" }}
                >
                  Friend Streak
                </span>
              </div>
              <button
                type="button"
                onClick={handleDismiss}
                disabled={phase === "working"}
                aria-label="Close"
                className="p-1 -mr-1 rounded-lg hover:bg-[var(--bg-input)] transition-colors cursor-pointer"
                style={{ color: "var(--text-mute)" }}
              >
                <X size={16} />
              </button>
            </div>

            {phase === "done" ? (
              <div className="space-y-4">
                <div className="flex items-center gap-3">
                  <div
                    className="w-10 h-10 rounded-full flex items-center justify-center shrink-0 border"
                    style={{
                      background: "var(--bg-input)",
                      borderColor: "var(--olive)",
                      color: "var(--olive-text)",
                    }}
                  >
                    <Check size={18} />
                  </div>
                  <div>
                    <h3
                      id="fey-postgame-streak-title"
                      className="font-serif font-bold text-lg leading-snug"
                      style={{ color: "var(--text)" }}
                    >
                      Invite sent to {selectedFriend.username}
                    </h3>
                    <p className="text-xs mt-0.5" style={{ color: "var(--text-dim)" }}>
                      {selectedFriend.pushReady
                        ? `We just sent ${selectedFriend.username} a notification to accept.`
                        : `They'll see your ${targetDays}-day invite the moment they open Fey.`}
                    </p>
                  </div>
                </div>

                {env === "ios-needs-install" && (
                  <div
                    className="rounded-xl border p-3.5 space-y-2 text-xs"
                    style={{ borderColor: "var(--border-dim)", background: "var(--bg-input)" }}
                  >
                    <p className="font-semibold" style={{ color: "var(--text)" }}>
                      Want alerts when {selectedFriend.username} plays?
                    </p>
                    <ol className="space-y-1.5" style={{ color: "var(--text-dim)" }}>
                      <li className="flex items-center gap-1.5">
                        <span className="font-mono text-[10px]">1</span>
                        Tap <Share size={12} className="text-[var(--olive)]" /> <strong>Share</strong> in Safari or Chrome
                      </li>
                      <li className="flex items-center gap-1.5">
                        <span className="font-mono text-[10px]">2</span>
                        Tap <SquarePlus size={12} className="text-[var(--olive)]" /> <strong>Add to Home Screen</strong>
                      </li>
                      <li className="flex items-center gap-1.5">
                        <span className="font-mono text-[10px]">3</span>
                        Open <strong>Fey</strong> from your Home Screen to turn on alerts
                      </li>
                    </ol>
                  </div>
                )}

                <div className="flex flex-col sm:flex-row gap-2 pt-1">
                  {!selectedFriend.pushReady && (
                    <a
                      href={whatsappUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex-1 py-2.5 px-3.5 rounded-xl border text-xs font-semibold text-center transition-colors hover:bg-[var(--bg-input)]"
                      style={{ borderColor: "var(--olive)", color: "var(--olive-text)" }}
                    >
                      Ping on WhatsApp
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={handleOpenFriendStreaks}
                    className="flex-1 py-2.5 px-4 rounded-xl text-xs font-bold text-white transition-opacity hover:opacity-95 cursor-pointer"
                    style={{ background: "var(--terra)" }}
                  >
                    Open Friend Streaks
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <div>
                  <h3
                    id="fey-postgame-streak-title"
                    className="font-serif font-bold text-xl leading-snug"
                    style={{ color: "var(--text)" }}
                  >
                    Keep playing with {selectedFriend.username}?
                  </h3>
                  <p className="text-xs sm:text-sm mt-1 leading-relaxed" style={{ color: "var(--text-dim)" }}>
                    {needsPushOptIn
                      ? `Start a Friend Streak and turn on alerts so you know when ${selectedFriend.username} plays or nudges you.`
                      : `Play any quick sprint or game each day together. We'll nudge you both before midnight so your streak stays alive.`}
                  </p>
                </div>

                {/* Friend selector (when more than 1 eligible friend) */}
                {contacts.length > 1 ? (
                  <div className="flex items-center gap-2 flex-wrap">
                    {contacts.map((c) => {
                      const active = c.userId === selectedFriend.userId;
                      return (
                        <button
                          key={c.userId}
                          type="button"
                          onClick={() => setSelectedId(c.userId)}
                          className="flex items-center gap-2 px-2.5 py-1.5 rounded-xl border text-xs font-medium transition-colors cursor-pointer"
                          style={{
                            borderColor: active ? "var(--olive)" : "var(--border-dim)",
                            background: active ? "var(--bg-input)" : "transparent",
                            color: active ? "var(--text)" : "var(--text-dim)",
                          }}
                        >
                          <UserAvatar avatar={c.avatar} alt={c.username} size="xs" />
                          <span className="truncate max-w-[110px]">{c.username}</span>
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <div
                    className="flex items-center justify-between gap-3 p-3 rounded-xl border"
                    style={{ borderColor: "var(--border-dim)", background: "var(--bg-input)" }}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <UserAvatar avatar={selectedFriend.avatar} alt={selectedFriend.username} size="sm" />
                      <div className="min-w-0">
                        <p className="text-sm font-semibold truncate" style={{ color: "var(--text)" }}>
                          {selectedFriend.username}
                        </p>
                        <p className="text-[11px] truncate" style={{ color: "var(--text-mute)" }}>
                          {selectedFriend.sourceLabel}
                          {selectedFriend.pushReady ? " · Notifications on" : ""}
                        </p>
                      </div>
                    </div>
                  </div>
                )}

                {/* Goal duration pills */}
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium" style={{ color: "var(--text-dim)" }}>
                    Streak goal
                  </span>
                  <div className="flex items-center gap-1.5">
                    {TARGET_OPTIONS.map((days) => {
                      const active = targetDays === days;
                      return (
                        <button
                          key={days}
                          type="button"
                          onClick={() => setTargetDays(days)}
                          className="px-3 py-1 rounded-lg border text-xs font-mono font-semibold transition-colors cursor-pointer"
                          style={{
                            borderColor: active ? "var(--olive)" : "var(--border-dim)",
                            background: active ? "var(--olive)" : "transparent",
                            color: active ? "#ffffff" : "var(--text-dim)",
                          }}
                        >
                          {days}d
                        </button>
                      );
                    })}
                  </div>
                </div>

                {needsPushOptIn && (
                  <p className="text-[11px] flex items-center gap-1.5" style={{ color: "var(--olive-text)" }}>
                    <BellRing size={12} className="shrink-0" />
                    <span>Turns on Fey notifications on this device in one tap.</span>
                  </p>
                )}

                {errorMsg && (
                  <p className="text-xs font-medium" style={{ color: "var(--red)" }}>
                    {errorMsg}
                  </p>
                )}

                <div className="flex flex-col gap-2 pt-1">
                  <button
                    type="button"
                    onClick={handleStartStreak}
                    disabled={phase === "working"}
                    className="w-full py-2.5 px-4 rounded-xl text-xs sm:text-sm font-bold text-white transition-opacity hover:opacity-95 disabled:opacity-60 cursor-pointer flex items-center justify-center gap-2"
                    style={{ background: "var(--terra)" }}
                  >
                    {phase === "working" ? (
                      <>
                        <Loader2 size={14} className="animate-spin" />
                        <span>Starting streak...</span>
                      </>
                    ) : needsPushOptIn ? (
                      `Start ${targetDays}-day streak & turn on alerts`
                    ) : (
                      `Start ${targetDays}-day streak`
                    )}
                  </button>

                  <div className="flex items-center justify-between pt-1">
                    <button
                      type="button"
                      onClick={handleDismiss}
                      disabled={phase === "working"}
                      className="text-xs font-medium hover:underline cursor-pointer"
                      style={{ color: "var(--text-mute)" }}
                    >
                      Not now
                    </button>
                    <button
                      type="button"
                      onClick={handleOpenFriendStreaks}
                      disabled={phase === "working"}
                      className="text-xs font-semibold hover:underline cursor-pointer"
                      style={{ color: "var(--olive-text)" }}
                    >
                      See all friends
                    </button>
                  </div>
                </div>
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
