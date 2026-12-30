"use client";

import { useEffect, useId, useState } from "react";
import { Calendar, Check } from "lucide-react";
import { analytics } from "@/lib/analytics";
import {
  buildGoogleCalendarUrl,
  downloadDailyReminderIcs,
  getSavedCalendarTime,
  saveCalendarTime,
} from "@/lib/calendar-reminder";

export type CalendarReminderVariant = "editorial" | "compact";

export default function CalendarReminderCard({
  variant = "editorial",
  source = "sprint",
}: {
  variant?: CalendarReminderVariant;
  source?: "sprint" | "profile" | "quant_plan";
}) {
  const timeId = useId();
  const [time, setTime] = useState("18:00");
  const [feedback, setFeedback] = useState<string | null>(null);
  const calendarKind = source === "quant_plan" ? "quant_plan" : "daily";

  useEffect(() => {
    setTime(getSavedCalendarTime());
  }, []);

  function handleTimeChange(next: string) {
    setTime(next);
    saveCalendarTime(next);
    setFeedback(null);
  }

  function handleAppleOutlook() {
    saveCalendarTime(time);
    downloadDailyReminderIcs(time, calendarKind);
    analytics.track("calendar_reminder_added", { provider: "ics", time, source });
    setFeedback("Calendar file downloaded. Open it to add your daily reminder.");
  }

  function handleGoogleCalendar() {
    saveCalendarTime(time);
    const url = buildGoogleCalendarUrl(time, calendarKind);
    window.open(url, "_blank", "noopener,noreferrer");
    analytics.track("calendar_reminder_added", { provider: "google", time, source });
    setFeedback("Opened Google Calendar. Tap Save to set your daily reminder.");
  }

  if (variant === "compact") {
    return (
      <div
        className="pt-3.5 mt-3.5 border-t space-y-2.5"
        style={{ borderColor: "var(--border-dim)" }}
      >
        <div className="flex items-center gap-1.5">
          <Calendar size={13} className="text-[var(--olive)] shrink-0" />
          <p className="text-xs font-semibold" style={{ color: "var(--text)" }}>
            Or add a daily calendar reminder
          </p>
        </div>
        <p className="text-[11px] leading-relaxed" style={{ color: "var(--text-dim)" }}>
          Repeats every day in your own calendar with a direct link back to Fey.
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5">
            <label
              htmlFor={timeId}
              className="text-[11px] font-medium"
              style={{ color: "var(--text-dim)" }}
            >
              Time
            </label>
            <input
              id={timeId}
              type="time"
              value={time}
              onChange={(e) => handleTimeChange(e.target.value)}
              className="px-2 py-1.5 rounded-lg border text-xs font-mono"
              style={{
                borderColor: "var(--border-dim)",
                background: "var(--bg-input)",
                color: "var(--text)",
              }}
            />
          </div>
          <button
            type="button"
            onClick={handleAppleOutlook}
            className="px-2.5 py-1.5 rounded-lg border text-xs font-semibold transition-colors hover:bg-[var(--bg-input)] cursor-pointer"
            style={{ borderColor: "var(--border)", color: "var(--text)" }}
          >
            Apple or Outlook
          </button>
          <button
            type="button"
            onClick={handleGoogleCalendar}
            className="px-2.5 py-1.5 rounded-lg border text-xs font-semibold transition-colors hover:bg-[var(--bg-input)] cursor-pointer"
            style={{ borderColor: "var(--border)", color: "var(--text)" }}
          >
            Google Calendar
          </button>
        </div>
        {feedback && (
          <p
            className="text-[11px] flex items-center gap-1.5"
            style={{ color: "var(--olive-text)" }}
          >
            <Check size={12} className="shrink-0" />
            <span>{feedback}</span>
          </p>
        )}
      </div>
    );
  }

  return (
    <div
      className="w-full rounded-2xl p-5 border surface text-left"
      style={{ borderColor: "var(--border)" }}
    >
      <div className="mb-3">
        <p
          className="text-[10px] font-mono uppercase tracking-[0.14em] mb-1"
          style={{ color: "var(--olive-text)" }}
        >
          Tomorrow
        </p>
        <h3
          className="font-serif font-bold text-lg sm:text-xl leading-snug"
          style={{ color: "var(--text)" }}
        >
          Say the next idea clearly.
        </h3>
        <p className="text-xs sm:text-sm leading-relaxed mt-1" style={{ color: "var(--text-dim)" }}>
          One take shows you where your thoughts drift. Coming back tomorrow is where articulation
          sticks. Set a time now so tomorrow is easy to start.
        </p>
      </div>

      <div
        className="rounded-xl p-4 border border-dashed"
        style={{
          borderColor: "var(--border)",
          background: "var(--bg-card)",
        }}
      >
        <p className="text-xs sm:text-sm font-semibold mb-1" style={{ color: "var(--text)" }}>
          Make it a habit: a daily reminder
        </p>
        <p className="text-xs leading-relaxed mb-3.5" style={{ color: "var(--text-dim)" }}>
          Pick a time and tap a button. It goes in your own calendar as an event that repeats every
          day, with a link back here.
        </p>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-2">
            <label
              htmlFor={timeId}
              className="text-xs font-medium"
              style={{ color: "var(--text-dim)" }}
            >
              Time
            </label>
            <input
              id={timeId}
              type="time"
              value={time}
              onChange={(e) => handleTimeChange(e.target.value)}
              className="px-2.5 py-2 rounded-lg border text-xs font-mono"
              style={{
                borderColor: "var(--border)",
                background: "var(--bg-input)",
                color: "var(--text)",
              }}
            />
          </div>

          <button
            type="button"
            onClick={handleAppleOutlook}
            className="px-3.5 py-2 rounded-lg border text-xs font-semibold transition-colors hover:bg-[var(--bg-input)] cursor-pointer"
            style={{ borderColor: "var(--border)", color: "var(--text)" }}
          >
            Apple or Outlook
          </button>

          <button
            type="button"
            onClick={handleGoogleCalendar}
            className="px-3.5 py-2 rounded-lg border text-xs font-semibold transition-colors hover:bg-[var(--bg-input)] cursor-pointer"
            style={{ borderColor: "var(--border)", color: "var(--text)" }}
          >
            Google Calendar
          </button>
        </div>

        {feedback && (
          <p
            className="mt-3 text-xs flex items-center gap-1.5"
            style={{ color: "var(--olive-text)" }}
          >
            <Check size={13} className="shrink-0" />
            <span>{feedback}</span>
          </p>
        )}
      </div>
    </div>
  );
}
