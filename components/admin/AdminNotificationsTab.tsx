"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  AtSign,
  Bell,
  CalendarClock,
  CheckCircle2,
  Clock,
  Layers,
  Mail,
  Pencil,
  Play,
  RefreshCw,
  RotateCcw,
  Send,
  Smartphone,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { getStoredPushEndpoint } from "@/lib/push-notifications";
import {
  DEFAULT_FALLBACK_NAME,
  FALLBACK_NAME_SUGGESTIONS,
  getEmailCtaLabel,
  getMaxBodyLength,
  hasUsernameToken,
  MAX_TITLE_LENGTH,
  parseEditorialEmailBlocks,
  parseInlineBold,
  personalizeBroadcastText,
  type BroadcastChannel,
  type ScheduledBroadcastItem,
} from "@/lib/admin-broadcasts-shared";

interface AdminPushOverview {
  serverNowUtc: string;
  supabaseConnected?: boolean;
  vapidConfigured: boolean;
  cronSecretConfigured: boolean;
  resendConfigured?: boolean;
  emailFrom?: string;
  fleet: {
    totalDevices: number;
    activeDevices: number;
    pausedDevices: number;
    disabledDevices: number;
    registeredMembersTotal: number;
    registeredDevicesActive: number;
    registeredDevicesPaused: number;
    registeredMembersReachable: number;
    registeredMembersReachableWithPaused: number;
    guestDevicesActive: number;
    lastDailySentIso: string | null;
    lastAnySentIso: string | null;
  };
  diagnostics: Record<string, number>;
  scheduledBroadcasts?: ScheduledBroadcastItem[];
}

interface BroadcastPreset {
  id: string;
  label: string;
  recommendedChannel: BroadcastChannel;
  title: string;
  body: string;
  url: string;
}

const PRESETS: BroadcastPreset[] = [
  {
    id: "reintroduce-fey",
    label: "Reintroducing Fey",
    recommendedChannel: "email",
    title: "A quick reintroduction to Fey, @username",
    body: `Hi @username,

You signed up for Fey a little while ago, and we have been quietly shaping it into something much clearer. If you have wondered what Fey is really for, here is the honest answer.

> If you cannot explain an idea simply in your own voice, you do not truly understand it yet.

Most days, we skim articles, save threads, and watch videos — and forget half of it by the next morning. Fey is built to turn that passive reading into real clarity, and to make sharpening your mind something you can enjoy with friends.

## What you can do inside Fey
- **90-Second Voice Sprints** — Pick an idea outside your usual circle, read up on it, and explain it out loud in 90 seconds. Your recordings stay in your personal library so you can hear yourself get sharper over time.
- **7-Day Classrooms** — Start a private, speak-to-unlock group with close friends where everyone tackles one topic and shares their take.
- **The Parlor** — Smart games built for curious people: Naija Trivia, Quant (daily mental math and 25-second speed sprints), Online Articulate, and The Podium.

No noise, no endless feeds — just a quiet corner of the internet to think deeper and speak more clearly.

Step back in whenever you have two quiet minutes today.`,
    url: "/",
  },
  {
    id: "new-year-2027-letter",
    label: "New Year 2027 Letter",
    recommendedChannel: "email",
    title: "A sharper 2027 starts in 90 seconds, @username",
    body: `Happy New Year, @username.

Most January habits fail because they ask for an hour a day. Fey asks for 90 seconds.

We built Fey around a simple idea: the fastest way to think clearly is to explain one concept out loud in your own words. No textbook, no lecture — just you, one topic, and a 90-second timer.

## Three ways to use Fey in 2027
- **Build a daily speaking habit** — Pick a suggested topic each day, distill what matters, and record your 90-second explanation.
- **Train your mental sharpness** — Try Quant for daily mental math and 25-second speed sprints, or test yourself on Naija Trivia.
- **Bring friends into The Parlor** — Host a live round of Online Articulate, spin hot-take slide decks in The Podium, or start a 7-day Classroom together.

Here is to a year of clearer thinking, better conversations, and ideas you actually remember.`,
    url: "/",
  },
  {
    id: "parlor-spotlight",
    label: "Meet The Parlor",
    recommendedChannel: "email",
    title: "More than solo study: welcome to The Parlor, @username",
    body: `Hi @username,

You may know Fey for 90-second voice sprints, but there is a whole social side to the platform built for friends, hangouts, and friendly rivalry: **The Parlor**.

## Four games waiting for you
- **Naija Trivia** — Fast-paced questions across Nigerian history, culture, and general knowledge, with 1v1 and group challenges you can share by link.
- **Quant** — Daily mental math training, adaptive level checks, 25-second speed sprints, and friend leagues.
- **Online Articulate** — The classic fast-paced word-describing party game, playable live with friends.
- **The Podium** — Spin a hot-take topic, add your angle, and get an instant 5-slide deck to present to the room.

Everything runs right in your browser — just open a game and share a link with your group.`,
    url: "/games",
  },
  {
    id: "feynman-habit",
    label: "The 90-Second Habit",
    recommendedChannel: "email",
    title: "The simplest test of what you actually know, @username",
    body: `Hi @username,

Reading something and nodding along feels like learning. Then someone asks you to explain it over dinner, and the words disappear.

> The Feynman Technique: when you force yourself to explain a concept plainly out loud, the gaps in your understanding show up immediately.

That is the heart of Fey.

## How a 90-second sprint works
- **Pick one idea** — Choose from your daily suggestion or explore a topic outside your usual field.
- **Explain it out loud** — Hit record and talk through it in plain, everyday words for 90 seconds.
- **Keep your voice library** — Listen back, retry if you want, and build a personal archive of ideas you genuinely own.

Try one topic today — 90 seconds is all it takes to feel the difference.`,
    url: "/",
  },
  {
    id: "personal-checkin",
    label: "Quick Check-In",
    recommendedChannel: "both",
    title: "Hey @username, got 90 seconds?",
    body: "Pick one topic today and explain it in your own words — clarity compounds fast.",
    url: "/",
  },
  {
    id: "study-nudge",
    label: "Back to the Study",
    recommendedChannel: "push",
    title: "One idea, in your own words",
    body: "Ninety seconds is enough to find out what you really understand. Step back into Fey today.",
    url: "/",
  },
];

const REASON_LABELS: Record<string, string> = {
  planned_daily: "Ready to send (Daily)",
  planned_streak_risk: "Ready to send (Streak at Risk)",
  planned_farewell: "Ready to send (Auto-Pause)",
  before_reminder_time: "Waiting for chosen reminder time",
  practiced_today: "Already practiced today",
  already_sent_today: "Already reminded today",
  quiet_hours: "In quiet hours (22:00–08:00)",
  min_gap: "Recently notified (<90m)",
  holdout: "In holdout group",
  paused: "Auto-paused",
};

const CHANNEL_LABEL: Record<BroadcastChannel, string> = {
  push: "Push",
  email: "Email",
  both: "Push + Email",
};

function formatTime(iso: string | null): string {
  if (!iso) return "Never";
  const d = new Date(iso);
  if (!Number.isFinite(d.getTime())) return "—";
  return d.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function toLocalDateTimeInputValue(iso: string): string {
  const d = new Date(iso);
  if (!Number.isFinite(d.getTime())) return defaultScheduledLocalValue();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function defaultScheduledLocalValue(): string {
  const d = new Date(Date.now() + 60 * 60 * 1000);
  d.setSeconds(0, 0);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export default function AdminNotificationsTab() {
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<AdminPushOverview | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Cron action state
  const [cronBusy, setCronBusy] = useState<"dry" | "live" | "resume" | null>(null);
  const [cronOutput, setCronOutput] = useState<string | null>(null);

  // Broadcast composer state
  const [channel, setChannel] = useState<BroadcastChannel>("email");
  const [activePresetId, setActivePresetId] = useState<string | null>(PRESETS[0].id);
  const [title, setTitle] = useState(PRESETS[0].title);
  const [body, setBody] = useState(PRESETS[0].body);
  const [url, setUrl] = useState(PRESETS[0].url);
  const [audience, setAudience] = useState<"registered" | "all">("registered");
  const [includePaused, setIncludePaused] = useState(true);
  const [respectQuietHours, setRespectQuietHours] = useState(true);
  const [fallbackName, setFallbackName] = useState(DEFAULT_FALLBACK_NAME);
  const [testEmail, setTestEmail] = useState("");

  // Delivery mode: send immediately or schedule for later
  const [deliveryMode, setDeliveryMode] = useState<"now" | "schedule">("now");
  const [scheduledForLocal, setScheduledForLocal] = useState<string>(() => defaultScheduledLocalValue());
  const [editingScheduledId, setEditingScheduledId] = useState<string | null>(null);
  const [previewSurface, setPreviewSurface] = useState<"email" | "push">("email");
  const [previewPersona, setPreviewPersona] = useState<"named" | "fallback">("named");

  const [broadcastBusy, setBroadcastBusy] = useState<
    "test" | "test_email" | "preview" | "send" | "schedule" | null
  >(null);
  const [queueBusyId, setQueueBusyId] = useState<string | null>(null);
  const [broadcastFeedback, setBroadcastFeedback] = useState<{
    tone: "ok" | "error" | "info";
    text: string;
  } | null>(null);

  const [refreshTick, setRefreshTick] = useState(0);

  const loadOverview = useCallback(() => {
    setLoading(true);
    setError(null);
    setRefreshTick((t) => t + 1);
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/admin/push", { cache: "no-store" })
      .then(async (res) => {
        const json = await res.json();
        if (cancelled) return;
        if (!res.ok || !json.success) {
          setError(json.error || "Could not load notification diagnostics.");
        } else {
          setData(json.data);
        }
      })
      .catch(() => {
        if (!cancelled) setError("Network error while loading notification diagnostics.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [refreshTick]);

  const usesUsernameToken = useMemo(
    () => hasUsernameToken(title) || hasUsernameToken(body),
    [title, body]
  );

  const localTimezoneLabel = useMemo(() => {
    try {
      return Intl.DateTimeFormat().resolvedOptions().timeZone || "Local time";
    } catch {
      return "Local time";
    }
  }, []);

  const scheduledList = data?.scheduledBroadcasts ?? [];
  const upcomingScheduled = scheduledList.filter((i) => i.status === "scheduled" || i.status === "sending");
  const recentScheduled = scheduledList
    .filter((i) => i.status !== "scheduled" && i.status !== "sending")
    .slice()
    .reverse()
    .slice(0, 6);

  const maxBodyLength = getMaxBodyLength(channel);

  function insertUsernameToken(target: "title" | "body") {
    if (target === "title") {
      setTitle((prev) => {
        const suffix = prev.length > 0 && !prev.endsWith(" ") ? " @username" : "@username";
        return (prev + suffix).slice(0, MAX_TITLE_LENGTH);
      });
    } else {
      setBody((prev) => {
        const suffix = prev.length > 0 && !prev.endsWith(" ") ? " @username" : "@username";
        return (prev + suffix).slice(0, maxBodyLength);
      });
    }
  }

  async function handleCronAction(mode: "dry" | "live") {
    if (
      mode === "live" &&
      !confirm(
        "Run the daily reminder cron right now? Eligible subscribers and due scheduled broadcasts will be sent immediately."
      )
    ) {
      return;
    }
    setCronBusy(mode);
    setCronOutput(null);
    try {
      const res = await fetch("/api/admin/push", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "trigger_cron", dryRun: mode === "dry" }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setCronOutput(`Error: ${json.error || "Cron run failed."}`);
      } else {
        const r = json.result;
        if (mode === "dry") {
          const plannedCount = Array.isArray(r.planned) ? r.planned.length : Number(r.planned || 0);
          setCronOutput(
            `Dry-run complete: scanned ${r.scanned} active device(s), ${plannedCount} daily reminders ready (${r.pausedRows} auto-paused, ${r.disabledRows} disabled). Scheduled broadcasts due: ${r.scheduledBroadcasts?.due ?? 0}. Leagues: ${r.leagues?.planned ?? 0}, Friend Streaks: ${r.friendStreaks?.planned ?? 0}.`
          );
        } else {
          setCronOutput(
            `Cron finished: ${r.sent ?? 0} daily sent, ${r.expired ?? 0} expired, ${r.failed ?? 0} failed. Scheduled broadcasts sent: ${r.scheduledBroadcasts?.sentBroadcasts ?? 0} (${r.scheduledBroadcasts?.deliveredDevices ?? 0} push, ${r.scheduledBroadcasts?.deliveredEmails ?? 0} email). Leagues: ${r.leagues?.sent ?? 0}, Friend Streaks: ${r.friendStreaks?.sent ?? 0}.`
          );
          loadOverview();
        }
      }
    } catch {
      setCronOutput("Network error while running cron.");
    } finally {
      setCronBusy(null);
    }
  }

  async function handleResumePaused() {
    if (!confirm("Resume all auto-paused devices and reset their ignored reminder count?")) return;
    setCronBusy("resume");
    setCronOutput(null);
    try {
      const res = await fetch("/api/admin/push", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "resume_paused" }),
      });
      const json = await res.json();
      if (res.ok && json.success) {
        setCronOutput(`Resumed ${json.resumedCount} auto-paused device(s).`);
        loadOverview();
      } else {
        setCronOutput(`Error: ${json.error || "Could not resume devices."}`);
      }
    } catch {
      setCronOutput("Network error while resuming devices.");
    } finally {
      setCronBusy(null);
    }
  }

  async function handleTestToSelf() {
    const endpoint = getStoredPushEndpoint();
    if (!endpoint) {
      setBroadcastFeedback({
        tone: "error",
        text: "This browser has no active push subscription. Turn on reminders in /profile first.",
      });
      return;
    }
    setBroadcastBusy("test");
    setBroadcastFeedback(null);
    try {
      const res = await fetch("/api/admin/push", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "broadcast",
          title,
          body,
          url,
          fallbackName,
          testEndpoint: endpoint,
        }),
      });
      const json = await res.json();
      if (res.ok && json.success) {
        setBroadcastFeedback({ tone: "ok", text: "Test push notification sent to this device." });
      } else {
        setBroadcastFeedback({ tone: "error", text: json.error || "Test notification failed." });
      }
    } catch {
      setBroadcastFeedback({ tone: "error", text: "Network error while sending test." });
    } finally {
      setBroadcastBusy(null);
    }
  }

  async function handleTestEmail() {
    if (!testEmail.trim()) {
      setBroadcastFeedback({ tone: "error", text: "Enter your email address to send a test email." });
      return;
    }
    setBroadcastBusy("test_email");
    setBroadcastFeedback(null);
    try {
      const res = await fetch("/api/admin/push", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "broadcast",
          title,
          body,
          url,
          fallbackName,
          testEmail: testEmail.trim(),
          testUsername: "Chidi",
        }),
      });
      const json = await res.json();
      if (res.ok && json.success) {
        setBroadcastFeedback({ tone: "ok", text: `Test email sent to ${testEmail.trim()}.` });
      } else {
        setBroadcastFeedback({ tone: "error", text: json.error || "Test email failed." });
      }
    } catch {
      setBroadcastFeedback({ tone: "error", text: "Network error while sending test email." });
    } finally {
      setBroadcastBusy(null);
    }
  }

  async function handleBroadcast(dryRun: boolean) {
    if (!title.trim() || !body.trim()) {
      setBroadcastFeedback({ tone: "error", text: "Enter both a title and message body." });
      return;
    }

    if (!dryRun) {
      const channelDesc =
        channel === "email"
          ? "all registered accounts by Email"
          : channel === "both"
          ? "Push-enabled devices + Email fallback for all other registered accounts"
          : audience === "registered"
          ? "registered members by Web Push"
          : "all push subscribers by Web Push";
      const tokenNote = usesUsernameToken
        ? `\nPersonalization: @username (fallback: "${fallbackName.trim() || DEFAULT_FALLBACK_NAME}")`
        : "";
      if (
        !confirm(
          `Send this broadcast now to ${channelDesc}?\n\nTitle: ${title.trim()}\nMessage: ${body.trim()}${tokenNote}`
        )
      ) {
        return;
      }
    }

    setBroadcastBusy(dryRun ? "preview" : "send");
    setBroadcastFeedback(null);
    try {
      const res = await fetch("/api/admin/push", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "broadcast",
          title,
          body,
          url,
          audience,
          channel,
          includePaused,
          respectQuietHours,
          fallbackName,
          dryRun,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setBroadcastFeedback({ tone: "error", text: json.error || "Broadcast request failed." });
        return;
      }

      if (dryRun) {
        if (channel === "email") {
          setBroadcastFeedback({
            tone: "info",
            text: `Preview: ${json.emailTargeted ?? 0} registered member(s) would receive this email right now.`,
          });
        } else if (channel === "both") {
          setBroadcastFeedback({
            tone: "info",
            text: `Preview: ${json.targeted} push device(s) + ${json.emailTargeted ?? 0} fallback email(s) across ${json.uniqueUsers} member(s) (${json.quietSkipped} push skipped for quiet hours).`,
          });
        } else {
          setBroadcastFeedback({
            tone: "info",
            text: `Preview: ${json.targeted} push device(s) across ${json.uniqueUsers} member(s) would receive this right now (${json.quietSkipped} skipped for quiet hours).`,
          });
        }
      } else {
        const parts: string[] = [];
        if (channel !== "email") {
          parts.push(`Push: ${json.sent} delivered (${json.expired} expired, ${json.failed} failed)`);
        }
        if (channel !== "push") {
          parts.push(`Email: ${json.emailSent ?? 0} sent (${json.emailFailed ?? 0} failed)`);
        }
        setBroadcastFeedback({
          tone: "ok",
          text: `Broadcast sent — ${parts.join(" · ")}.`,
        });
        loadOverview();
      }
    } catch {
      setBroadcastFeedback({ tone: "error", text: "Network error while sending broadcast." });
    } finally {
      setBroadcastBusy(null);
    }
  }

  function startEditingScheduled(item: ScheduledBroadcastItem) {
    setEditingScheduledId(item.id);
    setActivePresetId(null);
    setChannel(item.channel);
    setTitle(item.title);
    setBody(item.body);
    setUrl(item.url || "/");
    setAudience(item.audience);
    setIncludePaused(item.includePaused);
    setRespectQuietHours(item.respectQuietHours);
    setFallbackName(item.fallbackName || DEFAULT_FALLBACK_NAME);
    setDeliveryMode("schedule");
    setScheduledForLocal(toLocalDateTimeInputValue(item.scheduledFor));
    setBroadcastFeedback({
      tone: "info",
      text: "Editing scheduled broadcast. Update any field above and click Save Changes.",
    });
    document.getElementById("broadcast-composer")?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function exitEditingScheduled() {
    setEditingScheduledId(null);
    setBroadcastFeedback(null);
  }

  async function handleScheduleBroadcast() {
    if (!title.trim() || !body.trim()) {
      setBroadcastFeedback({ tone: "error", text: "Enter both a title and message body." });
      return;
    }
    const parsedDate = new Date(scheduledForLocal);
    if (!scheduledForLocal || !Number.isFinite(parsedDate.getTime())) {
      setBroadcastFeedback({ tone: "error", text: "Choose a valid date and time." });
      return;
    }
    if (parsedDate.getTime() < Date.now()) {
      setBroadcastFeedback({ tone: "error", text: "Scheduled time must be in the future." });
      return;
    }

    const isEditing = Boolean(editingScheduledId);
    setBroadcastBusy("schedule");
    setBroadcastFeedback(null);
    try {
      const res = await fetch("/api/admin/push", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: isEditing ? "update_scheduled" : "schedule_broadcast",
          ...(isEditing ? { id: editingScheduledId } : {}),
          title,
          body,
          url,
          audience,
          channel,
          includePaused,
          respectQuietHours,
          fallbackName,
          scheduledFor: parsedDate.toISOString(),
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setBroadcastFeedback({
          tone: "error",
          text: json.error || (isEditing ? "Could not update scheduled broadcast." : "Could not schedule broadcast."),
        });
        return;
      }

      setBroadcastFeedback({
        tone: "ok",
        text: isEditing
          ? `Saved changes — scheduled (${CHANNEL_LABEL[channel]}) for ${formatTime(json.item.scheduledFor)}.`
          : `Scheduled (${CHANNEL_LABEL[channel]}) for ${formatTime(json.item.scheduledFor)}. It will dispatch automatically via the 5-minute cron.`,
      });
      setEditingScheduledId(null);
      setScheduledForLocal(defaultScheduledLocalValue());
      loadOverview();
    } catch {
      setBroadcastFeedback({
        tone: "error",
        text: isEditing ? "Network error while saving changes." : "Network error while scheduling broadcast.",
      });
    } finally {
      setBroadcastBusy(null);
    }
  }

  async function handleCancelScheduled(id: string) {
    if (!confirm("Cancel this scheduled notification?")) return;
    setQueueBusyId(id);
    try {
      const res = await fetch("/api/admin/push", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "cancel_scheduled", id }),
      });
      const json = await res.json();
      if (res.ok && json.success) {
        if (editingScheduledId === id) {
          setEditingScheduledId(null);
        }
        loadOverview();
      } else {
        setBroadcastFeedback({ tone: "error", text: json.error || "Could not cancel scheduled broadcast." });
      }
    } catch {
      setBroadcastFeedback({ tone: "error", text: "Network error while cancelling broadcast." });
    } finally {
      setQueueBusyId(null);
    }
  }

  async function handleSendScheduledNow(item: ScheduledBroadcastItem) {
    if (!confirm(`Send "${item.title}" right now instead of waiting for ${formatTime(item.scheduledFor)}?`)) {
      return;
    }
    setQueueBusyId(item.id);
    try {
      const res = await fetch("/api/admin/push", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "send_scheduled_now", id: item.id }),
      });
      const json = await res.json();
      if (res.ok && json.success) {
        setBroadcastFeedback({
          tone: "ok",
          text: `Sent scheduled broadcast early: ${json.sent ?? 0} push, ${json.emailSent ?? 0} email delivered.`,
        });
        loadOverview();
      } else {
        setBroadcastFeedback({ tone: "error", text: json.error || "Could not send scheduled broadcast." });
      }
    } catch {
      setBroadcastFeedback({ tone: "error", text: "Network error while sending scheduled broadcast." });
    } finally {
      setQueueBusyId(null);
    }
  }

  const fleet = data?.fleet;
  const diagEntries = Object.entries(data?.diagnostics ?? {});
  const previewFallback = fallbackName.trim() || DEFAULT_FALLBACK_NAME;
  const usesEmail = channel === "email" || channel === "both";
  const usesPush = channel === "push" || channel === "both";
  const activePreviewSurface: "email" | "push" =
    channel === "email" ? "email" : channel === "push" ? "push" : previewSurface;
  const previewUsername = previewPersona === "named" ? "Chidi" : null;
  const previewTitle = personalizeBroadcastText(
    title.trim() || "Notification title",
    previewUsername,
    previewFallback
  );
  const previewBody = personalizeBroadcastText(
    body.trim() || "Notification message body will appear here.",
    previewUsername,
    previewFallback
  );
  const previewBlocks = parseEditorialEmailBlocks(previewBody);
  const previewPath = url.trim().startsWith("/") ? url.trim() : "/";
  const previewCtaLabel = getEmailCtaLabel(previewPath);
  const previewFromAddress = data?.emailFrom || "Fey <hello@fey.lokinlabs.com.ng>";
  const bodyExceedsChannelLimit = body.length > maxBodyLength;

  return (
    <div className="space-y-6">
      {/* Fleet Sync Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs" style={{ color: "var(--text-dim)" }}>
          Reach opted-in devices by Web Push or every registered scholar by Email (Resend), personalized with{" "}
          <code className="font-mono">@username</code>.
        </p>
        <button
          type="button"
          onClick={loadOverview}
          disabled={loading}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-mono hover:bg-[var(--bg-input)] transition-colors cursor-pointer disabled:opacity-50"
          style={{ borderColor: "var(--border-dim)", color: "var(--text)" }}
        >
          <RefreshCw size={13} className={loading ? "animate-spin" : ""} />
          <span>Refresh Fleet</span>
        </button>
      </div>

      {error && (
        <div
          className="p-3.5 rounded-xl border text-xs font-mono flex items-center gap-2"
          style={{ borderColor: "var(--red)", color: "var(--red)", background: "rgba(181, 58, 58, 0.08)" }}
        >
          <AlertTriangle size={15} className="shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Fleet KPI Cards */}
      {fleet && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="surface border rounded-2xl p-5" style={{ borderColor: "var(--border-dim)" }}>
            <div className="flex items-center justify-between text-xs font-mono uppercase mb-2" style={{ color: "var(--text-mute)" }}>
              <span>Active Push Devices</span>
              <Smartphone size={14} style={{ color: "var(--olive)" }} />
            </div>
            <div className="font-mono text-3xl font-bold tabular-nums" style={{ color: "var(--olive)" }}>
              {fleet.activeDevices}
            </div>
            <div className="text-[11px] font-mono mt-1 tabular-nums" style={{ color: "var(--text-mute)" }}>
              {fleet.totalDevices} total · {fleet.pausedDevices} auto-paused · {fleet.disabledDevices} off
            </div>
          </div>

          <div className="surface border rounded-2xl p-5" style={{ borderColor: "var(--border-dim)" }}>
            <div className="flex items-center justify-between text-xs font-mono uppercase mb-2" style={{ color: "var(--text-mute)" }}>
              <span>Registered Reach</span>
              <Users size={14} style={{ color: "var(--olive)" }} />
            </div>
            <div className="font-mono text-3xl font-bold tabular-nums" style={{ color: "var(--text)" }}>
              {fleet.registeredMembersTotal}
              <span className="text-sm font-normal ml-1" style={{ color: "var(--text-mute)" }}>
                emails
              </span>
            </div>
            <div className="text-[11px] font-mono mt-1 tabular-nums" style={{ color: "var(--text-mute)" }}>
              {fleet.registeredMembersReachableWithPaused} also on push ({fleet.registeredMembersReachable} active)
            </div>
          </div>

          <div className="surface border rounded-2xl p-5" style={{ borderColor: "var(--border-dim)" }}>
            <div className="flex items-center justify-between text-xs font-mono uppercase mb-2" style={{ color: "var(--text-mute)" }}>
              <span>Last Daily Send</span>
              <Bell size={14} style={{ color: "var(--gold)" }} />
            </div>
            <div className="font-mono text-lg font-bold tabular-nums" style={{ color: "var(--text)" }}>
              {formatTime(fleet.lastDailySentIso)}
            </div>
            <div className="text-[11px] font-mono mt-1 tabular-nums" style={{ color: "var(--text-mute)" }}>
              Last any push: {formatTime(fleet.lastAnySentIso)}
            </div>
          </div>

          <div className="surface border rounded-2xl p-5" style={{ borderColor: "var(--border-dim)" }}>
            <div className="flex items-center justify-between text-xs font-mono uppercase mb-2" style={{ color: "var(--text-mute)" }}>
              <span>Server Config</span>
              <CheckCircle2 size={14} style={{ color: "var(--olive)" }} />
            </div>
            <div className="space-y-1 text-xs font-mono mt-1">
              <div className="flex items-center justify-between">
                <span style={{ color: "var(--text-mute)" }}>Web Push (VAPID)</span>
                <span style={{ color: data?.vapidConfigured ? "var(--olive)" : "var(--red)" }}>
                  {data?.vapidConfigured ? "Ready" : "Missing"}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span style={{ color: "var(--text-mute)" }}>Email (Resend)</span>
                <span style={{ color: data?.resendConfigured ? "var(--olive)" : "var(--gold)" }}>
                  {data?.resendConfigured ? "Ready" : "Add Key"}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span style={{ color: "var(--text-mute)" }}>Cron Scheduler</span>
                <span style={{ color: data?.cronSecretConfigured ? "var(--olive)" : "var(--red)" }}>
                  {data?.cronSecretConfigured ? "Every 5m" : "Missing"}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Broadcast Composer */}
      <div
        id="broadcast-composer"
        className="surface border rounded-2xl p-6 space-y-5"
        style={{ borderColor: editingScheduledId ? "var(--olive)" : "var(--border-dim)" }}
      >
        {editingScheduledId && (
          <div
            className="px-3.5 py-2.5 rounded-xl border flex flex-wrap items-center justify-between gap-2 text-xs font-mono"
            style={{
              borderColor: "var(--olive)",
              background: "rgba(68, 78, 44, 0.08)",
              color: "var(--olive)",
            }}
          >
            <div className="inline-flex items-center gap-2 font-semibold">
              <Pencil size={13} />
              <span>Editing a queued broadcast — save changes below or cancel to exit edit mode.</span>
            </div>
            <button
              type="button"
              onClick={exitEditingScheduled}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-[11px] font-semibold hover:bg-[var(--bg-card)] transition-colors cursor-pointer"
              style={{ borderColor: "var(--olive)", color: "var(--olive)" }}
            >
              <X size={11} />
              <span>Cancel Edit</span>
            </button>
          </div>
        )}
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="font-serif text-base font-bold">Broadcast &amp; Scheduled Messages</h3>
            <p className="text-xs mt-0.5" style={{ color: "var(--text-dim)" }}>
              Send now or schedule for later. Use <code className="font-mono">@username</code> anywhere to personalize per scholar.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {PRESETS.map((preset) => {
              const isEmailPreset = preset.recommendedChannel === "email";
              const isSelected = activePresetId === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => {
                    setActivePresetId(preset.id);
                    setChannel(preset.recommendedChannel);
                    setTitle(preset.title);
                    setBody(preset.body);
                    setUrl(preset.url);
                    setBroadcastFeedback(null);
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-[11px] font-mono transition-colors cursor-pointer"
                  style={{
                    borderColor: isSelected ? "var(--olive)" : "var(--border-dim)",
                    background: isSelected ? "rgba(68, 78, 44, 0.12)" : "transparent",
                    color: "var(--olive)",
                  }}
                >
                  {isEmailPreset ? <Mail size={10} /> : <Bell size={10} />}
                  <span>{preset.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Channel Picker */}
        <div className="space-y-1.5">
          <label className="block text-[11px] font-mono uppercase" style={{ color: "var(--text-mute)" }}>
            Delivery Channel
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {(
              [
                {
                  id: "both" as const,
                  label: "Push + Email Fallback",
                  desc: "Push if enabled, Email for everyone else",
                  icon: Layers,
                },
                {
                  id: "email" as const,
                  label: "Email (All Registered)",
                  desc: `All ${fleet?.registeredMembersTotal ?? 0} registered accounts`,
                  icon: Mail,
                },
                {
                  id: "push" as const,
                  label: "Web Push Only",
                  desc: `${fleet?.activeDevices ?? 0} opted-in devices`,
                  icon: Smartphone,
                },
              ]
            ).map((opt) => {
              const Icon = opt.icon;
              const active = channel === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setChannel(opt.id)}
                  className="p-3 rounded-xl border text-left transition-colors cursor-pointer"
                  style={{
                    borderColor: active ? "var(--olive)" : "var(--border-dim)",
                    background: active ? "rgba(68, 78, 44, 0.1)" : "var(--bg-input)",
                  }}
                >
                  <div className="flex items-center gap-2 text-xs font-mono font-bold" style={{ color: active ? "var(--olive)" : "var(--text)" }}>
                    <Icon size={13} />
                    <span>{opt.label}</span>
                  </div>
                  <div className="text-[11px] mt-0.5" style={{ color: "var(--text-dim)" }}>
                    {opt.desc}
                  </div>
                </button>
              );
            })}
          </div>

          {usesEmail && !data?.resendConfigured && (
            <div
              className="mt-2 p-3 rounded-xl border text-xs flex items-start gap-2"
              style={{ borderColor: "var(--gold)", background: "rgba(166, 124, 30, 0.08)", color: "var(--text)" }}
            >
              <Mail size={14} className="shrink-0 mt-0.5" style={{ color: "var(--gold)" }} />
              <div>
                <strong>Resend is not connected yet.</strong> Add{" "}
                <code className="font-mono">RESEND_API_KEY</code> (and optionally{" "}
                <code className="font-mono">RESEND_FROM_EMAIL</code>, default{" "}
                <code className="font-mono">{data?.emailFrom || "Fey <hello@fey.lokinlabs.com.ng>"}</code>) in
                Vercel Environment Variables and redeploy to send emails.
              </div>
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left: Form */}
          <div className="lg:col-span-2 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {usesPush ? (
                <div>
                  <label className="block text-[11px] font-mono uppercase mb-1.5" style={{ color: "var(--text-mute)" }}>
                    Push Audience
                  </label>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setAudience("registered")}
                      className="flex-1 py-2 px-3 rounded-xl border text-xs font-mono font-semibold transition-colors cursor-pointer"
                      style={{
                        borderColor: audience === "registered" ? "var(--olive)" : "var(--border-dim)",
                        background: audience === "registered" ? "rgba(68, 78, 44, 0.12)" : "var(--bg-input)",
                        color: audience === "registered" ? "var(--olive)" : "var(--text-dim)",
                      }}
                    >
                      Registered
                    </button>
                    <button
                      type="button"
                      onClick={() => setAudience("all")}
                      className="flex-1 py-2 px-3 rounded-xl border text-xs font-mono font-semibold transition-colors cursor-pointer"
                      style={{
                        borderColor: audience === "all" ? "var(--olive)" : "var(--border-dim)",
                        background: audience === "all" ? "rgba(68, 78, 44, 0.12)" : "var(--bg-input)",
                        color: audience === "all" ? "var(--olive)" : "var(--text-dim)",
                      }}
                    >
                      All + Guests
                    </button>
                  </div>
                </div>
              ) : (
                <div>
                  <label className="block text-[11px] font-mono uppercase mb-1.5" style={{ color: "var(--text-mute)" }}>
                    Email Audience
                  </label>
                  <div
                    className="py-2 px-3 rounded-xl border text-xs font-mono"
                    style={{ borderColor: "var(--border-dim)", background: "var(--bg-input)", color: "var(--text-dim)" }}
                  >
                    All active registered accounts ({fleet?.registeredMembersTotal ?? 0})
                  </div>
                </div>
              )}

              <div>
                <label htmlFor="broadcast-url" className="block text-[11px] font-mono uppercase mb-1.5" style={{ color: "var(--text-mute)" }}>
                  Destination Path
                </label>
                <input
                  id="broadcast-url"
                  type="text"
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  placeholder="/"
                  className="w-full px-3 py-2 rounded-xl border text-xs font-mono focus:outline-none focus:ring-1 focus:ring-[var(--olive)]"
                  style={{ borderColor: "var(--border-dim)", background: "var(--bg-input)", color: "var(--text)" }}
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5 gap-2">
                <label htmlFor="broadcast-title" className="text-[11px] font-mono uppercase" style={{ color: "var(--text-mute)" }}>
                  {channel === "email" ? "Email Subject & Heading" : "Title / Email Subject"}
                </label>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => insertUsernameToken("title")}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[10px] font-mono font-semibold hover:bg-[var(--bg-input)] transition-colors cursor-pointer"
                    style={{ borderColor: "var(--border-dim)", color: "var(--olive)" }}
                  >
                    <AtSign size={10} />
                    <span>Insert @username</span>
                  </button>
                  <span className="text-[10px] font-mono tabular-nums" style={{ color: "var(--text-mute)" }}>
                    {title.length} / {MAX_TITLE_LENGTH}
                  </span>
                </div>
              </div>
              <input
                id="broadcast-title"
                type="text"
                maxLength={MAX_TITLE_LENGTH}
                value={title}
                onChange={(e) => {
                  setActivePresetId(null);
                  setTitle(e.target.value);
                }}
                placeholder="A quick reintroduction to Fey, @username"
                className="w-full px-3.5 py-2.5 rounded-xl border text-sm focus:outline-none focus:ring-1 focus:ring-[var(--olive)]"
                style={{ borderColor: "var(--border-dim)", background: "var(--bg-input)", color: "var(--text)" }}
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5 gap-2">
                <label htmlFor="broadcast-body" className="text-[11px] font-mono uppercase" style={{ color: "var(--text-mute)" }}>
                  {channel === "email" ? "Editorial Email Body" : "Message Body"}
                </label>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => insertUsernameToken("body")}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[10px] font-mono font-semibold hover:bg-[var(--bg-input)] transition-colors cursor-pointer"
                    style={{ borderColor: "var(--border-dim)", color: "var(--olive)" }}
                  >
                    <AtSign size={10} />
                    <span>Insert @username</span>
                  </button>
                  <span
                    className="text-[10px] font-mono tabular-nums"
                    style={{ color: bodyExceedsChannelLimit ? "var(--red)" : "var(--text-mute)" }}
                  >
                    {body.length} / {maxBodyLength}
                  </span>
                </div>
              </div>
              <textarea
                id="broadcast-body"
                rows={channel === "email" ? 11 : 3}
                maxLength={channel === "email" ? maxBodyLength : undefined}
                value={body}
                onChange={(e) => {
                  setActivePresetId(null);
                  setBody(e.target.value);
                }}
                placeholder={
                  channel === "email"
                    ? "Write an editorial email introducing Fey..."
                    : "Write a concise, clear invitation back into Fey..."
                }
                className="w-full px-3.5 py-2.5 rounded-xl border text-sm leading-relaxed focus:outline-none focus:ring-1 focus:ring-[var(--olive)] resize-y"
                style={{
                  borderColor: bodyExceedsChannelLimit ? "var(--red)" : "var(--border-dim)",
                  background: "var(--bg-input)",
                  color: "var(--text)",
                }}
              />
              {channel === "email" ? (
                <p className="text-[10.5px] font-mono mt-1.5" style={{ color: "var(--text-mute)" }}>
                  Formatting: <code className="font-mono">## Section</code> · <code className="font-mono">&gt; Pull quote</code> ·{" "}
                  <code className="font-mono">- **Highlight** — description</code> · <code className="font-mono">**bold**</code>
                </p>
              ) : bodyExceedsChannelLimit ? (
                <p className="text-[11px] font-mono mt-1.5" style={{ color: "var(--red)" }}>
                  Push notifications are capped at {maxBodyLength} characters. Switch to Email (All Registered) for longer editorial letters, or shorten the message.
                </p>
              ) : null}
            </div>

            {/* Neutral Fallback Panel (shown whenever @username is present) */}
            {usesUsernameToken && (
              <div
                className="p-3.5 rounded-xl border space-y-2.5"
                style={{ borderColor: "var(--olive)", background: "rgba(68, 78, 44, 0.05)" }}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label
                    htmlFor="broadcast-fallback"
                    className="text-[11px] font-mono font-semibold uppercase"
                    style={{ color: "var(--olive)" }}
                  >
                    Neutral Fallback (when no username is set)
                  </label>
                  <div className="flex items-center gap-1.5">
                    {FALLBACK_NAME_SUGGESTIONS.map((suggestion) => (
                      <button
                        key={suggestion}
                        type="button"
                        onClick={() => setFallbackName(suggestion)}
                        className="px-2 py-0.5 rounded-md border text-[11px] font-mono transition-colors cursor-pointer"
                        style={{
                          borderColor:
                            fallbackName.trim().toLowerCase() === suggestion
                              ? "var(--olive)"
                              : "var(--border-dim)",
                          background:
                            fallbackName.trim().toLowerCase() === suggestion
                              ? "var(--olive)"
                              : "var(--bg-card)",
                          color:
                            fallbackName.trim().toLowerCase() === suggestion
                              ? "#FFFFFF"
                              : "var(--text-dim)",
                        }}
                      >
                        {suggestion}
                      </button>
                    ))}
                  </div>
                </div>
                <input
                  id="broadcast-fallback"
                  type="text"
                  maxLength={30}
                  value={fallbackName}
                  onChange={(e) => setFallbackName(e.target.value)}
                  placeholder={DEFAULT_FALLBACK_NAME}
                  className="w-full sm:w-64 px-3 py-1.5 rounded-lg border text-xs font-mono focus:outline-none focus:border-[var(--olive)]"
                  style={{ borderColor: "var(--border-dim)", background: "var(--bg-card)", color: "var(--text)" }}
                />
              </div>
            )}

            {/* Delivery Timing: Send Now vs Schedule for Later */}
            <div
              className="p-3.5 rounded-xl border space-y-3"
              style={{ borderColor: "var(--border-dim)", background: "var(--bg-input)" }}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] font-mono uppercase font-semibold" style={{ color: "var(--text-mute)" }}>
                  Delivery Timing
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setDeliveryMode("now")}
                    className="px-3 py-1 rounded-lg text-xs font-mono font-semibold transition-colors cursor-pointer"
                    style={{
                      background: deliveryMode === "now" ? "var(--olive)" : "var(--bg-card)",
                      color: deliveryMode === "now" ? "#FFFFFF" : "var(--text-dim)",
                    }}
                  >
                    Send Now
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeliveryMode("schedule")}
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-mono font-semibold transition-colors cursor-pointer"
                    style={{
                      background: deliveryMode === "schedule" ? "var(--olive)" : "var(--bg-card)",
                      color: deliveryMode === "schedule" ? "#FFFFFF" : "var(--text-dim)",
                    }}
                  >
                    <CalendarClock size={12} />
                    <span>Schedule for Later</span>
                  </button>
                </div>
              </div>

              {deliveryMode === "schedule" && (
                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <input
                    type="datetime-local"
                    value={scheduledForLocal}
                    onChange={(e) => setScheduledForLocal(e.target.value)}
                    aria-label="Scheduled date and time"
                    className="px-3 py-2 rounded-xl border text-xs font-mono focus:outline-none focus:border-[var(--olive)]"
                    style={{ borderColor: "var(--border-dim)", background: "var(--bg-card)", color: "var(--text)" }}
                  />
                  <span className="text-[11px] font-mono" style={{ color: "var(--text-mute)" }}>
                    {localTimezoneLabel} · dispatches within 5 minutes of target time
                  </span>
                </div>
              )}
            </div>

            {usesPush && (
              <div className="flex flex-wrap items-center gap-5 text-xs">
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={includePaused}
                    onChange={(e) => setIncludePaused(e.target.checked)}
                    className="accent-[var(--olive)]"
                  />
                  <span style={{ color: "var(--text-dim)" }}>Include auto-paused push devices</span>
                </label>

                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={respectQuietHours}
                    onChange={(e) => setRespectQuietHours(e.target.checked)}
                    className="accent-[var(--olive)]"
                  />
                  <span style={{ color: "var(--text-dim)" }}>Respect push quiet hours (22:00–08:00)</span>
                </label>
              </div>
            )}

            {/* Quick Test Email Row when Email channel is active */}
            {usesEmail && (
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="email"
                  value={testEmail}
                  onChange={(e) => setTestEmail(e.target.value)}
                  placeholder="your-email@example.com (for test email)"
                  className="flex-1 min-w-[200px] px-3 py-2 rounded-xl border text-xs font-mono focus:outline-none focus:border-[var(--olive)]"
                  style={{ borderColor: "var(--border-dim)", background: "var(--bg-input)", color: "var(--text)" }}
                />
                <button
                  type="button"
                  onClick={handleTestEmail}
                  disabled={broadcastBusy !== null}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border text-xs font-mono font-semibold hover:bg-[var(--bg-input)] transition-colors cursor-pointer disabled:opacity-50"
                  style={{ borderColor: "var(--border-dim)", color: "var(--text)" }}
                >
                  <Mail size={12} />
                  <span>{broadcastBusy === "test_email" ? "Sending..." : "Send Test Email"}</span>
                </button>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              {usesPush && (
                <button
                  type="button"
                  onClick={handleTestToSelf}
                  disabled={broadcastBusy !== null}
                  className="px-3.5 py-2.5 rounded-xl border text-xs font-mono font-semibold hover:bg-[var(--bg-input)] transition-colors cursor-pointer disabled:opacity-50"
                  style={{ borderColor: "var(--border-dim)", color: "var(--text)" }}
                >
                  {broadcastBusy === "test" ? "Sending test..." : "Send Test Push"}
                </button>
              )}

              <button
                type="button"
                onClick={() => handleBroadcast(true)}
                disabled={broadcastBusy !== null}
                className="px-3.5 py-2.5 rounded-xl border text-xs font-mono font-semibold hover:bg-[var(--bg-input)] transition-colors cursor-pointer disabled:opacity-50"
                style={{ borderColor: "var(--border-dim)", color: "var(--olive)" }}
              >
                {broadcastBusy === "preview" ? "Counting..." : "Preview Recipient Count"}
              </button>

              {deliveryMode === "now" && !editingScheduledId ? (
                <button
                  type="button"
                  onClick={() => handleBroadcast(false)}
                  disabled={broadcastBusy !== null}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-mono font-bold text-white transition-opacity cursor-pointer disabled:opacity-50"
                  style={{ background: "var(--terra)" }}
                >
                  <Send size={13} />
                  <span>{broadcastBusy === "send" ? "Sending..." : "Send Broadcast"}</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleScheduleBroadcast}
                  disabled={broadcastBusy !== null}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-mono font-bold text-white transition-opacity cursor-pointer disabled:opacity-50"
                  style={{ background: "var(--terra)" }}
                >
                  {editingScheduledId ? <Pencil size={13} /> : <CalendarClock size={13} />}
                  <span>
                    {broadcastBusy === "schedule"
                      ? editingScheduledId
                        ? "Saving..."
                        : "Scheduling..."
                      : editingScheduledId
                      ? "Save Changes"
                      : "Schedule Broadcast"}
                  </span>
                </button>
              )}
            </div>

            {broadcastFeedback && (
              <div
                className="p-3 rounded-xl border text-xs font-mono"
                style={{
                  borderColor:
                    broadcastFeedback.tone === "error"
                      ? "var(--red)"
                      : broadcastFeedback.tone === "ok"
                      ? "var(--olive)"
                      : "var(--border-dim)",
                  color:
                    broadcastFeedback.tone === "error"
                      ? "var(--red)"
                      : broadcastFeedback.tone === "ok"
                      ? "var(--olive)"
                      : "var(--text)",
                  background: "var(--bg-input)",
                }}
              >
                {broadcastFeedback.text}
              </div>
            )}
          </div>

          {/* Right: Live Preview */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-[11px] font-mono uppercase" style={{ color: "var(--text-mute)" }}>
                {activePreviewSurface === "email" ? "Live Email Preview" : "Live Push Preview"}
              </div>
              <div className="flex items-center gap-1.5">
                {channel === "both" && (
                  <div
                    className="inline-flex rounded-lg border p-0.5"
                    style={{ borderColor: "var(--border-dim)", background: "var(--bg-input)" }}
                  >
                    <button
                      type="button"
                      onClick={() => setPreviewSurface("email")}
                      className="px-2 py-0.5 rounded-md text-[10px] font-mono font-semibold transition-colors cursor-pointer"
                      style={{
                        background: activePreviewSurface === "email" ? "var(--olive)" : "transparent",
                        color: activePreviewSurface === "email" ? "#FFFFFF" : "var(--text-dim)",
                      }}
                    >
                      Email
                    </button>
                    <button
                      type="button"
                      onClick={() => setPreviewSurface("push")}
                      className="px-2 py-0.5 rounded-md text-[10px] font-mono font-semibold transition-colors cursor-pointer"
                      style={{
                        background: activePreviewSurface === "push" ? "var(--olive)" : "transparent",
                        color: activePreviewSurface === "push" ? "#FFFFFF" : "var(--text-dim)",
                      }}
                    >
                      Push
                    </button>
                  </div>
                )}

                {usesUsernameToken && activePreviewSurface === "email" && (
                  <div
                    className="inline-flex rounded-lg border p-0.5"
                    style={{ borderColor: "var(--border-dim)", background: "var(--bg-input)" }}
                  >
                    <button
                      type="button"
                      onClick={() => setPreviewPersona("named")}
                      className="px-2 py-0.5 rounded-md text-[10px] font-mono font-semibold transition-colors cursor-pointer"
                      style={{
                        background: previewPersona === "named" ? "var(--olive)" : "transparent",
                        color: previewPersona === "named" ? "#FFFFFF" : "var(--text-dim)",
                      }}
                    >
                      @Chidi
                    </button>
                    <button
                      type="button"
                      onClick={() => setPreviewPersona("fallback")}
                      className="px-2 py-0.5 rounded-md text-[10px] font-mono font-semibold transition-colors cursor-pointer"
                      style={{
                        background: previewPersona === "fallback" ? "var(--olive)" : "transparent",
                        color: previewPersona === "fallback" ? "#FFFFFF" : "var(--text-dim)",
                      }}
                    >
                      Fallback
                    </button>
                  </div>
                )}
              </div>
            </div>

            {activePreviewSurface === "email" ? (
              <div
                className="rounded-2xl border overflow-hidden shadow-sm"
                style={{ borderColor: "var(--border-dim)", background: "#F7F5F0" }}
              >
                {/* Inbox Header Strip */}
                <div
                  className="px-3.5 py-2.5 border-b space-y-1 text-[11px]"
                  style={{ borderColor: "#E5DFD3", background: "#FFFFFF", color: "#525746" }}
                >
                  <div className="flex items-baseline gap-1.5 min-w-0">
                    <span className="font-mono text-[10px] uppercase shrink-0" style={{ color: "#8B8F7E" }}>
                      From
                    </span>
                    <span className="font-medium truncate" style={{ color: "#16190D" }}>
                      {previewFromAddress}
                    </span>
                  </div>
                  <div className="flex items-baseline gap-1.5 min-w-0">
                    <span className="font-mono text-[10px] uppercase shrink-0" style={{ color: "#8B8F7E" }}>
                      Subj
                    </span>
                    <span className="font-semibold truncate" style={{ color: "#16190D" }}>
                      {previewTitle}
                    </span>
                  </div>
                </div>

                {/* Rendered Editorial Email Card (mirrors lib/email-sender.ts) */}
                <div className="p-3.5 max-h-[560px] overflow-y-auto" style={{ background: "#F4EFE6" }}>
                  <div
                    className="rounded-xl overflow-hidden"
                    style={{
                      background: "#FDFCFA",
                      border: "1px solid #DCD5C9",
                      borderTop: "4px solid #7A1C2E",
                    }}
                  >
                    <div className="px-5 pt-5 pb-3">
                      <div
                        className="text-[9px] font-bold uppercase tracking-[0.14em] mb-2"
                        style={{ color: "#444E2C" }}
                      >
                        FEY · THINK DEEPER, ARTICULATE CLEARLY
                      </div>
                      <h4
                        className="text-[17px] leading-snug font-bold mb-3.5"
                        style={{
                          fontFamily: "Georgia, 'Times New Roman', serif",
                          color: "#1E2211",
                        }}
                      >
                        {previewTitle}
                      </h4>
                      <div className="space-y-2.5">
                        {previewBlocks.map((block, idx) => {
                          if (block.type === "heading") {
                            return (
                              <div
                                key={idx}
                                className="pt-3 mt-3 text-[9.5px] font-bold uppercase tracking-[0.13em]"
                                style={{ borderTop: "1px solid #EAE4D8", color: "#444E2C" }}
                              >
                                {block.text}
                              </div>
                            );
                          }
                          if (block.type === "quote") {
                            return (
                              <div
                                key={idx}
                                className="my-2.5 px-3.5 py-2.5 rounded-r-lg italic text-[12.5px] leading-[1.55]"
                                style={{
                                  background: "#F4EFE6",
                                  borderLeft: "3px solid #7A1C2E",
                                  fontFamily: "Georgia, 'Times New Roman', serif",
                                  color: "#1E2211",
                                }}
                              >
                                {parseInlineBold(block.text).map((seg, sIdx) =>
                                  seg.bold ? (
                                    <strong key={sIdx} style={{ color: "#1E2211" }}>
                                      {seg.text}
                                    </strong>
                                  ) : (
                                    <span key={sIdx}>{seg.text}</span>
                                  )
                                )}
                              </div>
                            );
                          }
                          if (block.type === "list") {
                            return (
                              <ul key={idx} className="space-y-2 py-0.5">
                                {block.items.map((item, iIdx) => (
                                  <li
                                    key={iIdx}
                                    className="flex items-start gap-2 text-[12px] leading-[1.55]"
                                    style={{ color: "#2C3022" }}
                                  >
                                    <span className="font-bold shrink-0" style={{ color: "#7A1C2E" }}>
                                      &bull;
                                    </span>
                                    <span>
                                      {item.lead ? (
                                        <>
                                          <strong style={{ color: "#1E2211" }}>{item.lead}</strong>
                                          {" — "}
                                        </>
                                      ) : null}
                                      {parseInlineBold(item.text).map((seg, sIdx) =>
                                        seg.bold ? (
                                          <strong key={sIdx} style={{ color: "#1E2211" }}>
                                            {seg.text}
                                          </strong>
                                        ) : (
                                          <span key={sIdx}>{seg.text}</span>
                                        )
                                      )}
                                    </span>
                                  </li>
                                ))}
                              </ul>
                            );
                          }
                          if (block.type === "divider") {
                            return <hr key={idx} style={{ borderColor: "#EAE4D8" }} />;
                          }
                          return (
                            <p key={idx} className="text-[12.5px] leading-[1.6]" style={{ color: "#2C3022" }}>
                              {parseInlineBold(block.text).map((seg, sIdx) =>
                                seg.bold ? (
                                  <strong key={sIdx} style={{ color: "#1E2211" }}>
                                    {seg.text}
                                  </strong>
                                ) : (
                                  <span key={sIdx}>{seg.text}</span>
                                )
                              )}
                            </p>
                          );
                        })}
                      </div>
                      <div className="pt-3.5 pb-1.5">
                        <span
                          className="inline-block text-[12px] font-bold text-white px-4 py-2 rounded-lg"
                          style={{ background: "#7A1C2E" }}
                        >
                          {previewCtaLabel}
                        </span>
                        <div className="mt-1.5 text-[10px] font-mono truncate" style={{ color: "#6E735F" }}>
                          fey.lokinlabs.com.ng{previewPath}
                        </div>
                      </div>
                    </div>
                    <div
                      className="px-5 py-3 text-[10.5px] leading-snug space-y-1"
                      style={{ borderTop: "1px solid #EAE4D8", background: "#F9F6F0", color: "#525645" }}
                    >
                      <div>
                        Sent by <strong style={{ color: "#444E2C" }}>Fey</strong> (Lokin Labs)
                      </div>
                      <div className="text-[10px]" style={{ color: "#6E735F" }}>
                        <span className="underline" style={{ color: "#444E2C" }}>
                          fey.lokinlabs.com.ng
                        </span>
                        {" · "}
                        <span className="underline" style={{ color: "#444E2C" }}>
                          The Parlor
                        </span>
                        {" · "}
                        <span className="underline" style={{ color: "#444E2C" }}>
                          About Fey
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <>
                <div
                  className="rounded-2xl border p-4 space-y-1.5 shadow-sm"
                  style={{ borderColor: "var(--border-dim)", background: "var(--bg-input)" }}
                >
                  <div className="flex items-center justify-between text-[11px] font-mono" style={{ color: "var(--text-mute)" }}>
                    <span className="font-semibold" style={{ color: "var(--olive)" }}>
                      Fey {usesUsernameToken ? "· @Chidi" : ""}
                    </span>
                    <span>{deliveryMode === "schedule" ? formatTime(scheduledForLocal) : "now"}</span>
                  </div>
                  <div className="text-sm font-semibold leading-snug" style={{ color: "var(--text)" }}>
                    {personalizeBroadcastText(title.trim() || "Notification title", "Chidi", previewFallback)}
                  </div>
                  <div className="text-xs leading-relaxed" style={{ color: "var(--text-dim)" }}>
                    {personalizeBroadcastText(
                      body.trim() || "Notification message body will appear here.",
                      "Chidi",
                      previewFallback
                    )}
                  </div>
                  <div className="text-[10px] font-mono pt-1" style={{ color: "var(--text-mute)" }}>
                    Opens: {previewPath}
                  </div>
                </div>

                {usesUsernameToken && (
                  <div
                    className="rounded-2xl border p-4 space-y-1.5"
                    style={{ borderColor: "var(--border-dim)", background: "var(--bg-base)" }}
                  >
                    <div className="flex items-center justify-between text-[11px] font-mono" style={{ color: "var(--text-mute)" }}>
                      <span className="font-semibold" style={{ color: "var(--text-dim)" }}>
                        Fallback (no username)
                      </span>
                      <span className="px-1.5 py-0.5 rounded bg-[var(--bg-input)] text-[10px]">
                        {previewFallback}
                      </span>
                    </div>
                    <div className="text-sm font-semibold leading-snug" style={{ color: "var(--text)" }}>
                      {personalizeBroadcastText(title.trim() || "Notification title", null, previewFallback)}
                    </div>
                    <div className="text-xs leading-relaxed" style={{ color: "var(--text-dim)" }}>
                      {personalizeBroadcastText(
                        body.trim() || "Notification message body will appear here.",
                        null,
                        previewFallback
                      )}
                    </div>
                  </div>
                )}
              </>
            )}

            <p className="text-[11px] leading-relaxed" style={{ color: "var(--text-mute)" }}>
              {channel === "both"
                ? "Push + Email Fallback sends a push to opted-in devices and an editorial email to every other registered account — so nobody gets pinged twice."
                : channel === "email"
                ? "Sends a Fey-branded editorial email via Resend to every active registered scholar."
                : "Web Push delivers only to devices where notifications are enabled."}
            </p>
          </div>
        </div>
      </div>

      {/* Scheduled Broadcasts Queue */}
      <div className="surface border rounded-2xl p-6 space-y-4" style={{ borderColor: "var(--border-dim)" }}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-serif text-base font-bold">Scheduled Broadcast Queue</h3>
            <p className="text-xs mt-0.5" style={{ color: "var(--text-dim)" }}>
              Queued notifications dispatch automatically every 5 minutes when their target time arrives.
            </p>
          </div>
          <span
            className="px-2.5 py-1 rounded-lg text-[11px] font-mono font-bold tabular-nums"
            style={{ background: "var(--bg-input)", color: "var(--olive)" }}
          >
            {upcomingScheduled.length} Upcoming
          </span>
        </div>

        {upcomingScheduled.length === 0 ? (
          <div
            className="p-6 rounded-xl border text-center text-xs font-mono"
            style={{ borderColor: "var(--border-dim)", background: "var(--bg-input)", color: "var(--text-mute)" }}
          >
            <Clock size={18} className="mx-auto mb-1.5 opacity-60" />
            No notifications scheduled yet. Switch Delivery Timing to &ldquo;Schedule for Later&rdquo; above to queue one.
          </div>
        ) : (
          <div className="space-y-2.5">
            {upcomingScheduled.map((item) => (
              <div
                key={item.id}
                className="p-4 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                style={{ borderColor: "var(--border-dim)", background: "var(--bg-base)" }}
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono">
                    <span
                      className="px-2 py-0.5 rounded-md font-bold tabular-nums"
                      style={{ background: "rgba(68, 78, 44, 0.14)", color: "var(--olive)" }}
                    >
                      {formatTime(item.scheduledFor)}
                    </span>
                    <span className="px-2 py-0.5 rounded-md bg-[var(--bg-input)] text-[var(--text)] font-semibold">
                      {CHANNEL_LABEL[item.channel] || "Push"}
                    </span>
                    {(hasUsernameToken(item.title) || hasUsernameToken(item.body)) && (
                      <span
                        className="px-2 py-0.5 rounded-md"
                        style={{ background: "rgba(166, 124, 30, 0.14)", color: "var(--gold)" }}
                      >
                        @username · fallback: {item.fallbackName}
                      </span>
                    )}
                  </div>
                  <div className="text-sm font-semibold truncate" style={{ color: "var(--text)" }}>
                    {item.title}
                  </div>
                  <div className="text-xs line-clamp-2" style={{ color: "var(--text-dim)" }}>
                    {item.body}
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={queueBusyId === item.id || item.status === "sending"}
                    onClick={() => startEditingScheduled(item)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-mono font-semibold hover:bg-[var(--bg-input)] transition-colors cursor-pointer disabled:opacity-50"
                    style={{
                      borderColor: editingScheduledId === item.id ? "var(--olive)" : "var(--border-dim)",
                      background: editingScheduledId === item.id ? "rgba(68, 78, 44, 0.12)" : "transparent",
                      color: "var(--text)",
                    }}
                  >
                    <Pencil size={12} />
                    <span>{editingScheduledId === item.id ? "Editing" : "Edit"}</span>
                  </button>
                  <button
                    type="button"
                    disabled={queueBusyId === item.id}
                    onClick={() => handleSendScheduledNow(item)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-mono font-semibold hover:bg-[var(--bg-input)] transition-colors cursor-pointer disabled:opacity-50"
                    style={{ borderColor: "var(--border-dim)", color: "var(--olive)" }}
                  >
                    <Send size={12} />
                    <span>Send Now</span>
                  </button>
                  <button
                    type="button"
                    disabled={queueBusyId === item.id}
                    onClick={() => handleCancelScheduled(item.id)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs font-mono hover:bg-[var(--red-bg)] transition-colors cursor-pointer disabled:opacity-50"
                    style={{ borderColor: "var(--border-dim)", color: "var(--red)" }}
                  >
                    <Trash2 size={12} />
                    <span>Cancel</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {recentScheduled.length > 0 && (
          <div className="pt-3 border-t space-y-2" style={{ borderColor: "var(--border-dim)" }}>
            <div className="text-[11px] font-mono uppercase" style={{ color: "var(--text-mute)" }}>
              Recent History
            </div>
            <div className="space-y-1.5">
              {recentScheduled.map((item) => (
                <div
                  key={item.id}
                  className="px-3.5 py-2.5 rounded-xl border flex flex-wrap items-center justify-between gap-2 text-xs"
                  style={{ borderColor: "var(--border-dim)", background: "var(--bg-input)" }}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="px-2 py-0.5 rounded text-[10px] font-mono uppercase font-bold shrink-0"
                      style={{
                        background:
                          item.status === "sent"
                            ? "rgba(68, 78, 44, 0.14)"
                            : item.status === "failed"
                            ? "rgba(181, 58, 58, 0.14)"
                            : "var(--bg-card)",
                        color:
                          item.status === "sent"
                            ? "var(--olive)"
                            : item.status === "failed"
                            ? "var(--red)"
                            : "var(--text-mute)",
                      }}
                    >
                      {item.status}
                    </span>
                    <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[var(--bg-card)] text-[var(--text-dim)] shrink-0">
                      {CHANNEL_LABEL[item.channel] || "Push"}
                    </span>
                    <span className="font-medium truncate" style={{ color: "var(--text)" }}>
                      {item.title}
                    </span>
                  </div>
                  <div className="text-[11px] font-mono tabular-nums" style={{ color: "var(--text-mute)" }}>
                    {item.status === "sent" && item.resultSummary
                      ? `${item.resultSummary.sent} push · ${item.resultSummary.emailSent ?? 0} email · ${formatTime(item.sentAt)}`
                      : formatTime(item.scheduledFor)}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Daily Reminder Diagnostics & Controls */}
      <div className="surface border rounded-2xl p-6 space-y-4" style={{ borderColor: "var(--border-dim)" }}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="font-serif text-base font-bold">Daily Reminder Scheduler Diagnostics</h3>
            <p className="text-xs mt-0.5" style={{ color: "var(--text-dim)" }}>
              Live status of every active subscription right now, plus manual scheduler controls.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => handleCronAction("dry")}
              disabled={cronBusy !== null}
              className="px-3 py-2 rounded-xl border text-xs font-mono font-semibold hover:bg-[var(--bg-input)] transition-colors cursor-pointer disabled:opacity-50"
              style={{ borderColor: "var(--border-dim)", color: "var(--text)" }}
            >
              {cronBusy === "dry" ? "Checking..." : "Dry-Run Cron"}
            </button>
            <button
              type="button"
              onClick={() => handleCronAction("live")}
              disabled={cronBusy !== null}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-mono font-bold text-white transition-opacity cursor-pointer disabled:opacity-50"
              style={{ background: "var(--olive)" }}
            >
              <Play size={12} />
              <span>{cronBusy === "live" ? "Running..." : "Run Daily Cron Now"}</span>
            </button>
            {fleet && fleet.pausedDevices > 0 && (
              <button
                type="button"
                onClick={handleResumePaused}
                disabled={cronBusy !== null}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-mono font-semibold hover:bg-[var(--bg-input)] transition-colors cursor-pointer disabled:opacity-50"
                style={{ borderColor: "var(--gold)", color: "var(--gold)" }}
              >
                <RotateCcw size={12} />
                <span>Resume {fleet.pausedDevices} Paused</span>
              </button>
            )}
          </div>
        </div>

        {diagEntries.length > 0 ? (
          <div className="flex flex-wrap gap-2">
            {diagEntries.map(([reason, count]) => (
              <div
                key={reason}
                className="px-3 py-1.5 rounded-xl border text-xs font-mono flex items-center gap-2"
                style={{ borderColor: "var(--border-dim)", background: "var(--bg-input)" }}
              >
                <span style={{ color: "var(--text-dim)" }}>{REASON_LABELS[reason] || reason}</span>
                <strong style={{ color: "var(--text)" }}>{count}</strong>
              </div>
            ))}
          </div>
        ) : (
          !loading && (
            <p className="text-xs font-mono" style={{ color: "var(--text-mute)" }}>
              No active push subscriptions found.
            </p>
          )
        )}

        {cronOutput && (
          <div
            className="p-3 rounded-xl border text-xs font-mono"
            style={{ borderColor: "var(--border-dim)", background: "var(--bg-input)", color: "var(--text)" }}
          >
            {cronOutput}
          </div>
        )}
      </div>
    </div>
  );
}
