"use client";

import React, { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import {
  Bell,
  Check,
  CheckCircle2,
  Circle,
  Flame,
  Loader2,
  Send,
  Smartphone,
  Users,
  X,
} from "lucide-react";
import { useAppStore } from "@/store/useAppStore";
import { todayStr } from "@/lib/utils";
import {
  getPushEnvironment,
  subscribeToReminders,
  suggestedReminderMinutes,
  type PushEnvironment,
} from "@/lib/push-notifications";
import type {
  FriendContact,
  FriendStreakTargetDays,
  FriendStreakView,
} from "@/lib/friend-streaks";

interface FriendStreaksTabProps {
  onIncomingCountChange?: (count: number) => void;
  onNavigate?: () => void;
}

const TARGET_OPTIONS: FriendStreakTargetDays[] = [7, 14, 30];

export default function FriendStreaksTab({ onIncomingCountChange, onNavigate }: FriendStreaksTabProps) {
  const authUserId = useAppStore((s) => s.authUserId);
  const profile = useAppStore((s) => s.profile);
  const streakCurrent = useAppStore((s) => s.streak.current);
  const enabledCategories = useAppStore((s) => s.settings.enabledCategories);

  const [loading, setLoading] = useState(Boolean(authUserId));
  const [streaks, setStreaks] = useState<FriendStreakView[]>([]);
  const [contacts, setContacts] = useState<FriendContact[]>([]);
  const [myPushReady, setMyPushReady] = useState(false);
  const [pushEnv] = useState<PushEnvironment>(() => getPushEnvironment());
  const [selectedDays, setSelectedDays] = useState<FriendStreakTargetDays>(30);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [enablingPush, setEnablingPush] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: "ok" | "err"; text: string } | null>(null);

  const showFeedback = (kind: "ok" | "err", text: string) => {
    setFeedback({ kind, text });
    setTimeout(() => setFeedback((cur) => (cur?.text === text ? null : cur)), 3500);
  };

  const fetchFriendStreaks = useCallback(async (userId: string) => {
    const res = await fetch(
      `/api/friend-streaks?userId=${encodeURIComponent(userId)}&today=${encodeURIComponent(todayStr())}`
    );
    if (!res.ok) throw new Error("Failed to load");
    return res.json();
  }, []);

  const loadData = useCallback(async () => {
    if (!authUserId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const json = await fetchFriendStreaks(authUserId);
      const loadedStreaks = Array.isArray(json.streaks) ? (json.streaks as FriendStreakView[]) : [];
      setStreaks(loadedStreaks);
      setContacts(Array.isArray(json.contacts) ? (json.contacts as FriendContact[]) : []);
      setMyPushReady(Boolean(json.myPushReady));
      onIncomingCountChange?.(loadedStreaks.filter((s) => s.isIncomingInvite).length);
    } catch {
      showFeedback("err", "Could not load Friend Streaks right now.");
    } finally {
      setLoading(false);
    }
  }, [authUserId, fetchFriendStreaks, onIncomingCountChange]);

  useEffect(() => {
    if (!authUserId) return;
    let cancelled = false;
    fetchFriendStreaks(authUserId)
      .then((json) => {
        if (cancelled) return;
        const loadedStreaks = Array.isArray(json.streaks) ? (json.streaks as FriendStreakView[]) : [];
        setStreaks(loadedStreaks);
        setContacts(Array.isArray(json.contacts) ? (json.contacts as FriendContact[]) : []);
        const serverPushReady = Boolean(json.myPushReady);
        setMyPushReady(serverPushReady);
        onIncomingCountChange?.(loadedStreaks.filter((s) => s.isIncomingInvite).length);

        // If the browser already granted notifications before sign-in, quietly link
        // the existing push subscription to this signed-in userId.
        if (
          !serverPushReady &&
          getPushEnvironment() === "supported" &&
          typeof Notification !== "undefined" &&
          Notification.permission === "granted"
        ) {
          const storeState = useAppStore.getState();
          subscribeToReminders({
            userId: authUserId,
            reminderMinutes: suggestedReminderMinutes(),
            streak: storeState.streak.current,
            categories: storeState.settings.enabledCategories,
          })
            .then((res) => {
              if (!cancelled && res.ok && res.stored) setMyPushReady(true);
            })
            .catch(() => {});
        }
      })
      .catch(() => {
        if (!cancelled) showFeedback("err", "Could not load Friend Streaks right now.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [authUserId, fetchFriendStreaks, onIncomingCountChange]);

  const handleEnablePush = async () => {
    if (!authUserId) return;
    setEnablingPush(true);
    try {
      const result = await subscribeToReminders({
        userId: authUserId,
        reminderMinutes: suggestedReminderMinutes(),
        streak: streakCurrent,
        categories: enabledCategories,
      });
      if (result.ok) {
        setMyPushReady(true);
        showFeedback("ok", "Notifications turned on! You're ready for Friend Streaks.");
      } else if (result.reason === "denied") {
        showFeedback("err", "Notifications are blocked in your browser settings.");
      } else {
        showFeedback("err", "Could not enable notifications on this device.");
      }
    } finally {
      setEnablingPush(false);
    }
  };

  const handleInvite = async (contact: FriendContact) => {
    if (!authUserId) return;
    setBusyId(contact.userId);
    try {
      const res = await fetch("/api/friend-streaks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "invite",
          userId: authUserId,
          username: profile.username || "Scholar",
          avatar: profile.avatar || "/avatars/avatar-scholar.svg",
          partnerId: contact.userId,
          partnerName: contact.username,
          partnerAvatar: contact.avatar,
          targetDays: selectedDays,
          today: todayStr(),
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        showFeedback("err", json.error || "Could not send invite.");
        return;
      }
      showFeedback(
        "ok",
        contact.pushReady
          ? `Invite sent to ${contact.username}! They'll get a notification to accept.`
          : `Invite created for ${contact.username}. They'll see it next time they open Fey.`
      );
      await loadData();
    } finally {
      setBusyId(null);
    }
  };

  const handleRespond = async (streakId: string, action: "accept" | "decline" | "end") => {
    if (!authUserId) return;
    setBusyId(streakId);
    try {
      const res = await fetch("/api/friend-streaks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          userId: authUserId,
          streakId,
          today: todayStr(),
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        showFeedback("err", json.error || "Action failed.");
        return;
      }
      if (action === "accept") {
        showFeedback("ok", "Friend Streak is live! Complete any sprint or game today.");
      }
      await loadData();
    } finally {
      setBusyId(null);
    }
  };

  const handleNudge = async (streak: FriendStreakView) => {
    if (!authUserId) return;
    setBusyId(streak.id);
    try {
      const res = await fetch("/api/friend-streaks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "nudge",
          userId: authUserId,
          streakId: streak.id,
          today: todayStr(),
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        showFeedback("err", json.error || "Could not send nudge.");
        return;
      }
      if (json.quietSkipped) {
        showFeedback("ok", `It's quiet hours for ${streak.partnerName} right now — we held the nudge.`);
      } else {
        showFeedback("ok", `Nudged ${streak.partnerName}!`);
      }
      await loadData();
    } finally {
      setBusyId(null);
    }
  };

  const incomingInvites = streaks.filter((s) => s.isIncomingInvite);
  const activeStreaks = streaks.filter((s) => s.status === "active");
  const outgoingInvites = streaks.filter((s) => s.isOutgoingInvite);

  const isSignedIn = Boolean(authUserId);
  const checklistComplete = isSignedIn && myPushReady;

  return (
    <div className="space-y-5">
      {/* Feedback banner */}
      <AnimatePresence>
        {feedback && (
          <motion.div
            key={feedback.text}
            initial={{ opacity: 0, y: -6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.16, ease: [0.23, 1, 0.32, 1] }}
            className="px-3.5 py-2.5 rounded-lg text-xs font-medium border"
            style={{
              background: feedback.kind === "ok" ? "rgba(68, 78, 44, 0.08)" : "rgba(181, 58, 58, 0.08)",
              borderColor: feedback.kind === "ok" ? "rgba(68, 78, 44, 0.25)" : "rgba(181, 58, 58, 0.25)",
              color: feedback.kind === "ok" ? "var(--olive)" : "var(--red)",
            }}
          >
            {feedback.text}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Readiness Checklist (shown until signed in + notifications enabled) */}
      {!checklistComplete && (
        <div
          className="p-4 rounded-xl border space-y-3"
          style={{ background: "var(--bg-input)", borderColor: "var(--border-dim)" }}
        >
          <div>
            <div className="text-[11px] font-mono uppercase tracking-wider font-semibold text-[var(--olive)]">
              Before you start
            </div>
            <p className="text-xs text-[var(--text-dim)] mt-0.5">
              Friend Streaks send live reminders in your friend&apos;s voice — no invite links needed.
            </p>
          </div>

          <div className="space-y-2">
            {/* Step 1: Signed in */}
            <div className="flex items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-2 min-w-0">
                {isSignedIn ? (
                  <CheckCircle2 size={16} className="text-[var(--olive)] shrink-0" />
                ) : (
                  <Circle size={16} className="text-[var(--text-mute)] shrink-0" />
                )}
                <span className={isSignedIn ? "text-[var(--text)] font-medium" : "text-[var(--text-dim)]"}>
                  Signed in to your Fey account
                </span>
              </div>
              {!isSignedIn && (
                <Link
                  href="/profile?auth=login"
                  onClick={() => {
                    onNavigate?.();
                    if (typeof window !== "undefined") {
                      window.dispatchEvent(new CustomEvent("fey:open-auth", { detail: { mode: "login" } }));
                    }
                  }}
                  className="text-[11px] font-semibold text-[var(--terra)] hover:underline shrink-0"
                >
                  Sign in
                </Link>
              )}
            </div>

            {/* Step 2: App installed & Notifications enabled */}
            <div className="flex items-start justify-between gap-3 text-xs">
              <div className="flex items-start gap-2 min-w-0">
                {myPushReady ? (
                  <CheckCircle2 size={16} className="text-[var(--olive)] shrink-0 mt-0.5" />
                ) : (
                  <Circle size={16} className="text-[var(--text-mute)] shrink-0 mt-0.5" />
                )}
                <div className="min-w-0">
                  <div className={myPushReady ? "text-[var(--text)] font-medium" : "text-[var(--text-dim)]"}>
                    Notifications enabled on this device
                  </div>
                  {!myPushReady && pushEnv === "ios-needs-install" && (
                    <p className="text-[11px] text-[var(--text-mute)] mt-0.5 flex items-center gap-1">
                      <Smartphone size={12} className="shrink-0" />
                      <span>On iPhone, tap Share → Add to Home Screen, then open Fey from your Home Screen.</span>
                    </p>
                  )}
                </div>
              </div>
              {!myPushReady && isSignedIn && pushEnv === "supported" && (
                <button
                  type="button"
                  onClick={handleEnablePush}
                  disabled={enablingPush}
                  className="px-2.5 py-1 rounded-lg text-[11px] font-semibold text-white bg-[var(--terra)] hover:opacity-90 transition-opacity cursor-pointer shrink-0 disabled:opacity-50"
                >
                  {enablingPush ? "Enabling..." : "Enable"}
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {loading ? (
        <div className="py-10 flex items-center justify-center gap-2 text-xs text-[var(--text-dim)]">
          <Loader2 size={16} className="animate-spin" />
          <span>Loading your circle...</span>
        </div>
      ) : !isSignedIn ? (
        <div className="py-6 text-center text-xs text-[var(--text-dim)]">
          Sign in to start Friend Streaks with people you&apos;ve played with.
        </div>
      ) : (
        <>
          {/* Incoming Invites */}
          {incomingInvites.length > 0 && (
            <div className="space-y-2">
              <div className="text-[11px] font-mono uppercase tracking-wider font-semibold text-[var(--terra)]">
                Pending Invites
              </div>
              {incomingInvites.map((invite) => (
                <div
                  key={invite.id}
                  className="p-3.5 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  style={{ borderColor: "rgba(122, 28, 46, 0.25)", background: "rgba(122, 28, 46, 0.04)" }}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={invite.partnerAvatar}
                      alt={invite.partnerName}
                      className="w-9 h-9 rounded-full object-cover border border-[var(--border-dim)] shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-[var(--text)] truncate">
                        {invite.partnerName}
                      </div>
                      <div className="text-xs text-[var(--text-dim)]">
                        Wants a {invite.targetDays}-day Friend Streak · Any Fey activity counts
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 self-end sm:self-auto shrink-0">
                    <button
                      type="button"
                      onClick={() => handleRespond(invite.id, "decline")}
                      disabled={busyId === invite.id}
                      className="px-3 py-1.5 rounded-lg text-xs font-medium text-[var(--text-dim)] hover:bg-[var(--bg-input)] transition-colors cursor-pointer"
                    >
                      Decline
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRespond(invite.id, "accept")}
                      disabled={busyId === invite.id}
                      className="px-3.5 py-1.5 rounded-lg text-xs font-semibold text-white bg-[var(--terra)] hover:opacity-90 transition-opacity cursor-pointer disabled:opacity-50"
                    >
                      {busyId === invite.id ? "Joining..." : "Accept"}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Active Friend Streaks */}
          {activeStreaks.length > 0 && (
            <div className="space-y-2.5">
              <div className="text-[11px] font-mono uppercase tracking-wider font-semibold text-[var(--olive)]">
                Active Friend Streaks ({activeStreaks.length})
              </div>
              {activeStreaks.map((s) => {
                const pct = Math.min(100, Math.round((s.currentStreak / Math.max(1, s.targetDays)) * 100));
                return (
                  <div
                    key={s.id}
                    className="p-4 rounded-xl border space-y-3"
                    style={{ borderColor: "var(--border-dim)", background: "var(--bg-card)" }}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={s.partnerAvatar}
                          alt={s.partnerName}
                          className="w-9 h-9 rounded-full object-cover border border-[var(--border-dim)] shrink-0"
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-serif font-bold text-[var(--text)] truncate">
                              {s.partnerName}
                            </span>
                            <span
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-mono font-bold"
                              style={{ background: "rgba(166, 124, 30, 0.12)", color: "var(--gold)" }}
                            >
                              <Flame size={11} />
                              {s.currentStreak}/{s.targetDays}d
                            </span>
                          </div>
                          <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-[var(--text-dim)] mt-0.5">
                            <span className="inline-flex items-center gap-1">
                              {s.iPlayedToday ? (
                                <Check size={12} className="text-[var(--olive)]" />
                              ) : (
                                <Circle size={10} className="text-[var(--text-mute)]" />
                              )}
                              You: {s.iPlayedToday ? "Done today" : "Not yet"}
                            </span>
                            <span className="inline-flex items-center gap-1">
                              {s.partnerPlayedToday ? (
                                <Check size={12} className="text-[var(--olive)]" />
                              ) : (
                                <Circle size={10} className="text-[var(--text-mute)]" />
                              )}
                              {s.partnerName}: {s.partnerPlayedToday ? "Done today" : "Waiting"}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {!s.partnerPlayedToday && s.partnerPushReady && (
                          <button
                            type="button"
                            onClick={() => handleNudge(s)}
                            disabled={!s.canNudge || busyId === s.id}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                            style={{
                              borderColor: s.canNudge ? "var(--terra)" : "var(--border-dim)",
                              color: s.canNudge ? "var(--terra)" : "var(--text-dim)",
                            }}
                            title={
                              s.canNudge
                                ? `Send a reminder to ${s.partnerName}`
                                : `You can nudge again in ${s.nudgeCooldownHoursRemaining}h`
                            }
                          >
                            <Send size={12} />
                            <span>{s.canNudge ? "Nudge" : "Nudged"}</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleRespond(s.id, "end")}
                          disabled={busyId === s.id}
                          className="p-1.5 rounded-lg text-[var(--text-mute)] hover:text-[var(--red)] hover:bg-[var(--bg-input)] transition-colors cursor-pointer"
                          title="End Friend Streak"
                          aria-label={`End streak with ${s.partnerName}`}
                        >
                          <X size={14} />
                        </button>
                      </div>
                    </div>

                    {/* Progress bar */}
                    <div className="h-1.5 w-full rounded-full overflow-hidden bg-[var(--bg-input)]">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{ width: `${pct}%`, background: "var(--gold)" }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Outgoing Invites */}
          {outgoingInvites.length > 0 && (
            <div className="space-y-2">
              <div className="text-[11px] font-mono uppercase tracking-wider font-semibold text-[var(--text-mute)]">
                Sent Invites
              </div>
              {outgoingInvites.map((inv) => (
                <div
                  key={inv.id}
                  className="px-3.5 py-2.5 rounded-xl border flex items-center justify-between gap-3"
                  style={{ borderColor: "var(--border-dim)" }}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={inv.partnerAvatar}
                      alt={inv.partnerName}
                      className="w-7 h-7 rounded-full object-cover border border-[var(--border-dim)] shrink-0"
                    />
                    <div className="text-xs text-[var(--text-dim)] truncate">
                      Waiting for <span className="font-semibold text-[var(--text)]">{inv.partnerName}</span> · {inv.targetDays}-day streak
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRespond(inv.id, "end")}
                    disabled={busyId === inv.id}
                    className="text-[11px] font-mono text-[var(--text-mute)] hover:text-[var(--text)] cursor-pointer shrink-0"
                  >
                    Cancel
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* People You've Played With (Auto-Contacts) */}
          <div className="space-y-3 pt-1">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-[11px] font-mono uppercase tracking-wider font-semibold text-[var(--olive)]">
                  People You&apos;ve Played With
                </div>
                <p className="text-[11px] text-[var(--text-dim)]">
                  Pick a goal and start a Friend Streak directly — no link needed.
                </p>
              </div>
              <div className="inline-flex items-center rounded-lg p-0.5 border border-[var(--border-dim)] bg-[var(--bg-input)]">
                {TARGET_OPTIONS.map((days) => (
                  <button
                    key={days}
                    type="button"
                    onClick={() => setSelectedDays(days)}
                    className="px-2.5 py-1 rounded-md text-[11px] font-mono font-semibold transition-colors cursor-pointer"
                    style={{
                      background: selectedDays === days ? "var(--bg-card)" : "transparent",
                      color: selectedDays === days ? "var(--text)" : "var(--text-dim)",
                      boxShadow: selectedDays === days ? "0 1px 2px rgba(0,0,0,0.06)" : "none",
                    }}
                  >
                    {days}d
                  </button>
                ))}
              </div>
            </div>

            {contacts.length === 0 ? (
              <div
                className="p-5 rounded-xl border text-center space-y-1.5"
                style={{ borderColor: "var(--border-dim)", background: "var(--bg-input)" }}
              >
                <Users size={18} className="mx-auto text-[var(--text-mute)]" />
                <div className="text-xs font-semibold text-[var(--text)]">No contacts yet</div>
                <p className="text-[11px] text-[var(--text-dim)] max-w-xs mx-auto">
                  Play a Trivia challenge, Quant League, or Classroom with a friend and they&apos;ll appear here automatically.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-[var(--border-dim)] border border-[var(--border-dim)] rounded-xl overflow-hidden max-h-56 overflow-y-auto">
                {contacts.map((c) => (
                  <div
                    key={c.userId}
                    className="px-3.5 py-2.5 flex items-center justify-between gap-3 bg-[var(--bg-card)]"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={c.avatar}
                        alt={c.username}
                        className="w-8 h-8 rounded-full object-cover border border-[var(--border-dim)] shrink-0"
                      />
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-[var(--text)] truncate">
                          {c.username}
                        </div>
                        <div className="flex items-center gap-1.5 text-[10px] text-[var(--text-dim)]">
                          <span>{c.sourceLabel}</span>
                          {c.pushReady && (
                            <>
                              <span>·</span>
                              <span className="inline-flex items-center gap-0.5 text-[var(--olive)] font-medium">
                                <Bell size={10} />
                                Notifications on
                              </span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleInvite(c)}
                      disabled={busyId === c.userId}
                      className="px-3 py-1.5 rounded-lg text-xs font-semibold text-white bg-[var(--terra)] hover:opacity-90 transition-opacity cursor-pointer shrink-0 disabled:opacity-50"
                    >
                      {busyId === c.userId ? "Sending..." : `Start ${selectedDays}d`}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
