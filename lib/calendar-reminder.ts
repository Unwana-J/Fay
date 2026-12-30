"use client";

import { SITE_URL } from "@/lib/seo";

const CALENDAR_TIME_KEY = "fey:calendar-reminder-time";
const DEFAULT_TIME = "18:00";

export function getSavedCalendarTime(): string {
  if (typeof window === "undefined") return DEFAULT_TIME;
  try {
    const saved = localStorage.getItem(CALENDAR_TIME_KEY);
    if (saved && /^\d{2}:\d{2}$/.test(saved)) return saved;
  } catch {
    /* ignore */
  }
  return DEFAULT_TIME;
}

export function saveCalendarTime(timeHHMM: string): void {
  if (!/^\d{2}:\d{2}$/.test(timeHHMM)) return;
  try {
    localStorage.setItem(CALENDAR_TIME_KEY, timeHHMM);
  } catch {
    /* ignore */
  }
}

function pad(n: number): string {
  return String(n).padStart(2, "0");
}

function formatLocalDateStamp(d: Date): string {
  return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}T${pad(d.getHours())}${pad(d.getMinutes())}00`;
}

function formatUtcStamp(d: Date): string {
  return `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}${pad(d.getUTCSeconds())}Z`;
}

/**
 * Computes the next occurrence (starting tomorrow if today's slot has already passed)
 * for the given HH:MM time in local time.
 */
function nextOccurrence(timeHHMM: string, durationMinutes = 10): { start: Date; end: Date } {
  const [hStr, mStr] = timeHHMM.split(":");
  const hours = Math.min(23, Math.max(0, Number(hStr) || 18));
  const minutes = Math.min(59, Math.max(0, Number(mStr) || 0));

  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate(), hours, minutes, 0, 0);
  if (start.getTime() <= now.getTime()) {
    start.setDate(start.getDate() + 1);
  }
  const end = new Date(start.getTime() + durationMinutes * 60 * 1000);
  return { start, end };
}

export type CalendarReminderKind = "daily" | "quant_plan";

function getReminderCopy(kind: CalendarReminderKind = "daily"): {
  url: string;
  title: string;
  description: string;
  uidPrefix: string;
} {
  if (kind === "quant_plan") {
    const url = `${SITE_URL}/games/mathletics?tab=plan&source=calendar`;
    return {
      url,
      title: "Fey: Daily Quant Practice",
      description: `Open today's focused Quant practice set on Fey (~3 minutes, untimed).\n\nStart today's set: ${url}`,
      uidPrefix: "fey-quant-plan",
    };
  }
  const url = `${SITE_URL}/?source=calendar`;
  return {
    url,
    title: "Fey: Daily 90-second take",
    description: `Open today's topic on Fey, read for a few minutes, and explain it out loud in 90 seconds.\n\nStart today's session: ${url}`,
    uidPrefix: "fey-daily-practice",
  };
}

/**
 * Builds a pre-filled recurring Google Calendar event URL.
 */
export function buildGoogleCalendarUrl(
  timeHHMM: string,
  kind: CalendarReminderKind = "daily"
): string {
  const { start, end } = nextOccurrence(timeHHMM, 10);
  const dates = `${formatLocalDateStamp(start)}/${formatLocalDateStamp(end)}`;
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  const copy = getReminderCopy(kind);

  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: copy.title,
    details: copy.description,
    location: copy.url,
    dates,
    recur: "RRULE:FREQ=DAILY",
    ctz: tz,
  });

  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

function escapeIcsText(text: string): string {
  return text
    .replace(/\\/g, "\\\\")
    .replace(/\n/g, "\\n")
    .replace(/,/g, "\\,")
    .replace(/;/g, "\\;");
}

/**
 * Builds an RFC 5545 .ics string for Apple Calendar, Outlook, and other calendar apps.
 * Uses floating local time so the reminder stays pinned to the user's chosen clock time.
 */
export function buildDailyReminderIcs(
  timeHHMM: string,
  kind: CalendarReminderKind = "daily"
): string {
  const { start, end } = nextOccurrence(timeHHMM, 10);
  const copy = getReminderCopy(kind);
  const url = copy.url;
  const uid = `${copy.uidPrefix}-${timeHHMM.replace(":", "")}@fey.lokinlabs.com.ng`;
  const dtStamp = formatUtcStamp(new Date());

  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Lokin Labs//Fey Daily Practice//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${uid}`,
    `DTSTAMP:${dtStamp}`,
    `DTSTART:${formatLocalDateStamp(start)}`,
    `DTEND:${formatLocalDateStamp(end)}`,
    "RRULE:FREQ=DAILY",
    `SUMMARY:${escapeIcsText(copy.title)}`,
    `DESCRIPTION:${escapeIcsText(copy.description)}`,
    `URL:${url}`,
    `LOCATION:${escapeIcsText(url)}`,
    "BEGIN:VALARM",
    "ACTION:DISPLAY",
    `DESCRIPTION:${escapeIcsText(
      kind === "quant_plan"
        ? "Time for today's Quant practice set on Fey."
        : "Time for today's 90-second take on Fey."
    )}`,
    "TRIGGER:PT0M",
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
  ];

  return `${lines.join("\r\n")}\r\n`;
}

/**
 * Triggers a browser download of the recurring .ics calendar file.
 */
export function downloadDailyReminderIcs(
  timeHHMM: string,
  kind: CalendarReminderKind = "daily"
): void {
  if (typeof window === "undefined") return;
  const ics = buildDailyReminderIcs(timeHHMM, kind);
  const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = objectUrl;
  link.download = kind === "quant_plan" ? "fey-quant-plan.ics" : "fey-daily-practice.ics";
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(objectUrl), 1500);
}
