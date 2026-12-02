"use client";

import { useEffect, useId, useState } from "react";
import { BellRing, Check, X } from "lucide-react";
import { analytics } from "@/lib/analytics";
import {
  formatReminderTime,
  getPushEnvironment,
  getStoredPushEndpoint,
  isStandalone,
  setPromptState,
  subscribeToReminders,
} from "@/lib/push-notifications";

const DISMISSED_KEY = "fey:installed-reminder-dismissed";

const TIME_SLOTS: number[] = [];
for (let m = 8 * 60; m <= 21 * 60 + 30; m += 30) TIME_SLOTS.push(m);

/**
 * Shown once on first launch inside the installed PWA (standalone mode) when
 * push notifications are supported (including iOS Home Screen installs) but not yet enabled.
 */
export default function InstalledReminderCard({
  userId,
  streak,
  categories,
}: {
  userId: string;
  streak: number;
  categories?: string[];
}) {
  const selectId = useId();
  const [visible, setVisible] = useState(false);
  const [reminderMinutes, setReminderMinutes] = useState(18 * 60);
  const [status, setStatus] = useState<"idle" | "working" | "done" | "denied">("idle");

  useEffect(() => {
    if (!isStandalone()) return;
    if (getPushEnvironment() !== "supported") return;
    if (Notification.permission === "denied") return;
    if (Notification.permission === "granted" && getStoredPushEndpoint()) return;
    try {
      if (localStorage.getItem(DISMISSED_KEY) === "1") return;
    } catch {
      /* ignore */
    }
    setVisible(true);
    analytics.track("installed_reminder_card_shown", { streak });
  }, [streak]);

  if (!visible) return null;

  function handleDismiss() {
    try {
      localStorage.setItem(DISMISSED_KEY, "1");
    } catch {
      /* ignore */
    }
    analytics.track("installed_reminder_card_dismissed", { status });
    setVisible(false);
  }

  async function handleEnable() {
    setStatus("working");
    const res = await subscribeToReminders({ userId, reminderMinutes, streak, categories });
    if (res.ok) {
      setPromptState({ status: "accepted", at: Date.now(), reminderMinutes });
      analytics.track("reminder_opt_in", {
        stored: res.stored,
        reminderMinutes,
        streak,
        presentation: "installed-welcome",
      });
      setStatus("done");
    } else if (res.reason === "denied") {
      setPromptState({ status: "denied", at: Date.now() });
      analytics.track("reminder_permission_denied", { streak, presentation: "installed-welcome" });
      setStatus("denied");
    } else {
      setStatus("idle");
    }
  }

  return (
    <div
      className="mb-5 p-4 sm:p-5 rounded-2xl border surface text-left"
      style={{ borderColor: "var(--olive)", background: "var(--bg-card)" }}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0">
          <div
            className="w-9 h-9 rounded-xl flex items-center justify-center border shrink-0 mt-0.5"
            style={{ borderColor: "var(--border-dim)", background: "var(--bg-input)" }}
          >
            {status === "done" ? (
              <Check size={16} className="text-[var(--olive)]" />
            ) : (
              <BellRing size={16} className="text-[var(--olive)]" />
            )}
          </div>
          <div className="min-w-0">
            <h3 className="font-serif font-bold text-sm sm:text-base" style={{ color: "var(--text)" }}>
              {status === "done"
                ? "Daily reminders are on"
                : status === "denied"
                ? "Notifications are blocked"
                : "Fey is installed — set your daily reminder"}
            </h3>
            <p className="text-xs leading-relaxed mt-0.5" style={{ color: "var(--text-dim)" }}>
              {status === "done"
                ? `We'll nudge you around ${formatReminderTime(reminderMinutes)} each day, unless you've already practised.`
                : status === "denied"
                ? "You can allow notifications for Fey anytime in your browser or system settings."
                : "Pick a time and we'll send one quiet daily nudge straight to your device. Never late at night."}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleDismiss}
          aria-label="Close reminder setup"
          className="p-1.5 rounded-lg transition-colors hover:bg-[var(--bg-input)] shrink-0 cursor-pointer"
          style={{ color: "var(--text-mute)" }}
        >
          <X size={14} />
        </button>
      </div>

      {(status === "idle" || status === "working") && (
        <div className="mt-3.5 pl-12 flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-1.5">
            <label htmlFor={selectId} className="text-xs font-medium" style={{ color: "var(--text-dim)" }}>
              Time
            </label>
            <select
              id={selectId}
              value={reminderMinutes}
              onChange={(e) => setReminderMinutes(Number(e.target.value))}
              disabled={status === "working"}
              className="px-2.5 py-1.5 rounded-lg border text-xs font-mono"
              style={{
                borderColor: "var(--border-dim)",
                background: "var(--bg-input)",
                color: "var(--text)",
              }}
            >
              {TIME_SLOTS.map((m) => (
                <option key={m} value={m}>
                  {formatReminderTime(m)}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={handleEnable}
            disabled={status === "working"}
            className="px-4 py-1.5 rounded-xl text-xs font-bold text-white transition-opacity disabled:opacity-60 cursor-pointer"
            style={{ background: "var(--terra)" }}
          >
            {status === "working" ? "Setting up..." : "Turn on reminders"}
          </button>

          <button
            type="button"
            onClick={handleDismiss}
            disabled={status === "working"}
            className="text-xs font-medium underline underline-offset-4 transition-opacity hover:opacity-80 cursor-pointer"
            style={{ color: "var(--text-dim)" }}
          >
            Not now
          </button>
        </div>
      )}
    </div>
  );
}
