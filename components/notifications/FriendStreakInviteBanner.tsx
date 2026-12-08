"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { Check, Flame, Loader2, X } from "lucide-react";
import { useAppStore } from "@/store/useAppStore";
import { todayStr } from "@/lib/utils";
import {
  getPushEnvironment,
  getStoredPushEndpoint,
  setPromptState,
  subscribeToReminders,
  suggestedReminderMinutes,
} from "@/lib/push-notifications";
import type { FriendStreakView } from "@/lib/friend-streaks";
import UserAvatar from "@/components/ui/UserAvatar";

const DISMISSED_KEY = "fey:dismissed-streak-invites";
const LINKED_USER_KEY = "fey:push-linked-user";
const REFETCH_COOLDOWN_MS = 30_000;

function readDismissed(): Set<string> {
  try {
    const raw = sessionStorage.getItem(DISMISSED_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? new Set(parsed.filter((x): x is string => typeof x === "string")) : new Set();
  } catch {
    return new Set();
  }
}

function saveDismissed(ids: Set<string>) {
  try {
    sessionStorage.setItem(DISMISSED_KEY, JSON.stringify(Array.from(ids)));
  } catch {
    /* ignore */
  }
}

/**
 * Surfaces incoming Friend Streak invites as a top-of-app banner immediately on login
 * (and when returning to the tab), so invites aren't hidden inside the Streak Calendar.
 * Also quietly links an existing browser push subscription to the signed-in authUserId
 * so instant invite/nudge push notifications reach this device right away.
 */
export default function FriendStreakInviteBanner() {
  const authUserId = useAppStore((s) => s.authUserId);
  const username = useAppStore((s) => s.profile.username);
  const streakCurrent = useAppStore((s) => s.streak.current);
  const enabledCategories = useAppStore((s) => s.settings.enabledCategories);
  const favoriteCategories = useAppStore((s) => s.settings.favoriteCategories);

  const [invites, setInvites] = useState<FriendStreakView[]>([]);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [acceptedName, setAcceptedName] = useState<string | null>(null);
  const lastFetchRef = useRef(0);

  // Quietly link an already-granted browser push subscription to the signed-in userId
  useEffect(() => {
    if (!authUserId || typeof window === "undefined") return;
    if (typeof Notification === "undefined" || Notification.permission !== "granted") return;
    const endpoint = getStoredPushEndpoint();
    if (!endpoint) return;

    const stamp = `${authUserId}:${endpoint}`;
    try {
      if (sessionStorage.getItem(LINKED_USER_KEY) === stamp) return;
      sessionStorage.setItem(LINKED_USER_KEY, stamp);
    } catch {
      /* ignore */
    }

    fetch("/api/push/subscribe", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        endpoint,
        userId: authUserId,
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      }),
    }).catch(() => {});
  }, [authUserId]);

  const fetchInvites = useCallback(
    async (force = false) => {
      if (!authUserId) {
        setInvites([]);
        return;
      }
      const now = Date.now();
      if (!force && now - lastFetchRef.current < REFETCH_COOLDOWN_MS) return;
      lastFetchRef.current = now;

      try {
        const res = await fetch(
          `/api/friend-streaks?userId=${encodeURIComponent(authUserId)}&today=${encodeURIComponent(todayStr())}`
        );
        if (!res.ok) return;
        const json = await res.json();
        const all = Array.isArray(json.streaks) ? (json.streaks as FriendStreakView[]) : [];
        const dismissed = readDismissed();
        setInvites(all.filter((s) => s.isIncomingInvite && !dismissed.has(s.id)));
      } catch {
        /* ignore offline/transient errors */
      }
    },
    [authUserId]
  );

  useEffect(() => {
    if (process.env.NODE_ENV !== "production" && typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      if (params.get("previewStreakInvite") === "1") {
        const timer = setTimeout(() => {
          setInvites([
            {
              id: "preview-invite-1",
              partnerId: "preview-sammy",
              partnerName: "Sammy",
              partnerAvatar: "/avatars/avatar-scholar.svg",
              partnerPushReady: true,
              targetDays: 7,
              status: "pending",
              currentStreak: 0,
              longestStreak: 0,
              iPlayedToday: false,
              partnerPlayedToday: false,
              isIncomingInvite: true,
              isOutgoingInvite: false,
              canNudge: false,
              nudgeCooldownHoursRemaining: 0,
              startedAt: null,
            },
          ]);
        }, 0);
        return () => clearTimeout(timer);
      }
    }
    if (!authUserId) return;
    let cancelled = false;
    const load = (force: boolean) => {
      if (!cancelled) void fetchInvites(force);
    };
    const timer = setTimeout(() => load(true), 0);

    const onFocus = () => load(false);
    const onVisibility = () => {
      if (document.visibilityState === "visible") load(false);
    };
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      cancelled = true;
      clearTimeout(timer);
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [authUserId, fetchInvites]);

  const handleRespond = async (invite: FriendStreakView, action: "accept" | "decline") => {
    if (process.env.NODE_ENV !== "production" && invite.id === "preview-invite-1") {
      setInvites([]);
      if (action === "accept") {
        setAcceptedName(invite.partnerName);
        setTimeout(() => {
          setAcceptedName((cur) => (cur === invite.partnerName ? null : cur));
        }, 5000);
      }
      return;
    }
    if (!authUserId || busyId) return;
    setBusyId(invite.id);
    try {
      // Bundle 1-tap notification opt-in right into the Accept tap if alerts aren't enabled yet
      if (
        action === "accept" &&
        getPushEnvironment() === "supported" &&
        typeof Notification !== "undefined" &&
        Notification.permission === "default"
      ) {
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
        }
      }

      const res = await fetch("/api/friend-streaks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          userId: authUserId,
          username: username || "Your friend",
          streakId: invite.id,
          today: todayStr(),
        }),
      });
      if (res.ok) {
        setInvites((prev) => prev.filter((item) => item.id !== invite.id));
        if (action === "accept") {
          setAcceptedName(invite.partnerName);
          setTimeout(() => {
            setAcceptedName((cur) => (cur === invite.partnerName ? null : cur));
          }, 5000);
        }
      }
    } finally {
      setBusyId(null);
    }
  };

  const handleDismiss = (inviteId: string) => {
    const dismissed = readDismissed();
    dismissed.add(inviteId);
    saveDismissed(dismissed);
    setInvites((prev) => prev.filter((item) => item.id !== inviteId));
  };

  const visibleInvites =
    authUserId || (process.env.NODE_ENV !== "production" && invites[0]?.id === "preview-invite-1")
      ? invites
      : [];
  const activeInvite = visibleInvites[0] ?? null;

  return (
    <AnimatePresence initial={false}>
      {activeInvite ? (
        <motion.div
          key={`invite-${activeInvite.id}`}
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
          className="w-full max-w-4xl mx-auto px-4 pt-3 sm:px-6"
          role="region"
          aria-label="Friend Streak invite"
        >
          <div
            className="rounded-xl border border-t-4 px-3.5 py-3 sm:px-4 sm:py-3.5 shadow-sm flex flex-col sm:flex-row sm:items-center gap-3 justify-between"
            style={{
              background: "var(--bg-card)",
              borderColor: "var(--border)",
              borderTopColor: "var(--terra)",
            }}
          >
            <div className="flex items-start sm:items-center gap-3 min-w-0">
              <UserAvatar
                avatar={activeInvite.partnerAvatar}
                alt={activeInvite.partnerName}
                size="sm"
                className="shrink-0 mt-0.5 sm:mt-0"
              />
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <Flame size={13} className="text-[var(--gold)] shrink-0" />
                  <p className="text-xs sm:text-sm font-semibold leading-snug" style={{ color: "var(--text)" }}>
                    {activeInvite.partnerName} invited you to a {activeInvite.targetDays}-day Friend Streak
                  </p>
                  {invites.length > 1 && (
                    <span
                      className="text-[10px] font-mono font-semibold px-1.5 py-0.5 rounded-full border"
                      style={{
                        borderColor: "var(--border-dim)",
                        color: "var(--text-mute)",
                        background: "var(--bg-input)",
                      }}
                    >
                      +{invites.length - 1} more
                    </span>
                  )}
                </div>
                <p className="text-[11px] sm:text-xs mt-0.5 leading-snug" style={{ color: "var(--text-dim)" }}>
                  Play any sprint or game each day together to keep the streak alive.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
              <button
                type="button"
                onClick={() => handleRespond(activeInvite, "decline")}
                disabled={busyId === activeInvite.id}
                className="px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors hover:bg-[var(--bg-input)] disabled:opacity-50 cursor-pointer"
                style={{ borderColor: "var(--border-dim)", color: "var(--text-dim)" }}
              >
                Decline
              </button>
              <button
                type="button"
                onClick={() => handleRespond(activeInvite, "accept")}
                disabled={busyId === activeInvite.id}
                className="px-3.5 py-1.5 rounded-lg text-xs font-bold text-white transition-opacity disabled:opacity-60 cursor-pointer flex items-center gap-1.5"
                style={{ background: "var(--terra)" }}
              >
                {busyId === activeInvite.id ? (
                  <Loader2 size={12} className="animate-spin" />
                ) : (
                  "Accept"
                )}
              </button>
              <button
                type="button"
                onClick={() => handleDismiss(activeInvite.id)}
                disabled={busyId === activeInvite.id}
                aria-label="Dismiss invite banner"
                className="p-1.5 rounded-lg hover:bg-[var(--bg-input)] transition-colors cursor-pointer"
                style={{ color: "var(--text-mute)" }}
              >
                <X size={14} />
              </button>
            </div>
          </div>
        </motion.div>
      ) : acceptedName ? (
        <motion.div
          key="invite-accepted"
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.2 }}
          className="w-full max-w-4xl mx-auto px-4 pt-3 sm:px-6"
        >
          <div
            className="rounded-xl border px-3.5 py-2.5 flex items-center justify-between gap-3"
            style={{
              background: "var(--bg-card)",
              borderColor: "var(--olive)",
            }}
          >
            <p className="text-xs font-medium flex items-center gap-1.5" style={{ color: "var(--olive-text)" }}>
              <Check size={13} className="shrink-0" />
              <span>Friend Streak started with {acceptedName}.</span>
            </p>
            <Link
              href="/?calendar=friends"
              onClick={() => setAcceptedName(null)}
              className="text-xs font-semibold underline underline-offset-2 shrink-0"
              style={{ color: "var(--olive-text)" }}
            >
              View
            </Link>
          </div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
