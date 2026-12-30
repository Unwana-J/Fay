"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  AtSign,
  Bell,
  CalendarClock,
  CheckCircle2,
  Clock,
  Play,
  RefreshCw,
  RotateCcw,
  Send,
  Smartphone,
  Trash2,
  Users,
} from "lucide-react";
import { getStoredPushEndpoint } from "@/lib/push-notifications";
import {
  DEFAULT_FALLBACK_NAME,
  FALLBACK_NAME_SUGGESTIONS,
  hasUsernameToken,
  personalizeBroadcastText,
  type ScheduledBroadcastItem,
} from "@/lib/admin-broadcasts-shared";

interface AdminPushOverview {
  serverNowUtc: string;
  supabaseConnected?: boolean;
  vapidConfigured: boolean;
  cronSecretConfigured: boolean;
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
  title: string;
  body: string;
  url: string;
}

const PRESETS: BroadcastPreset[] = [
  {
    id: "personal-checkin",
    label: "Personal Check-In",
    title: "Hey @username, got 90 seconds?",
    body: "Pick one topic today and explain it in your own words — clarity compounds fast.",
    url: "/",
  },
  {
    id: "new-year-2027",
    label: "New Year 2027",
    title: "A sharper year starts with 90 seconds, @username",
    body: "Make clear thinking one of your 2027 habits. Pick one topic and explain it in your own words today.",
    url: "/",
  },
  {
    id: "parlor-return",
    label: "Parlor Challenge",
    title: "Ready for a quick round, @username?",
    body: "Jump into Trivia or Quant Arena and challenge a friend today.",
    url: "/games/trivia",
  },
  {
    id: "study-nudge",
    label: "Back to the Study",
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
  const [title, setTitle] = useState(PRESETS[0].title);
  const [body, setBody] = useState(PRESETS[0].body);
  const [url, setUrl] = useState(PRESETS[0].url);
  const [audience, setAudience] = useState<"registered" | "all">("registered");
  const [includePaused, setIncludePaused] = useState(true);
  const [respectQuietHours, setRespectQuietHours] = useState(true);
  const [fallbackName, setFallbackName] = useState(DEFAULT_FALLBACK_NAME);

  // Delivery mode: send immediately or schedule for later
  const [deliveryMode, setDeliveryMode] = useState<"now" | "schedule">("now");
  const [scheduledForLocal, setScheduledForLocal] = useState<string>(() => defaultScheduledLocalValue());

  const [broadcastBusy, setBroadcastBusy] = useState<"test" | "preview" | "send" | "schedule" | null>(null);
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

  function insertUsernameToken(target: "title" | "body") {
    if (target === "title") {
      setTitle((prev) => {
        const suffix = prev.length > 0 && !prev.endsWith(" ") ? " @username" : "@username";
        return (prev + suffix).slice(0, 90);
      });
    } else {
      setBody((prev) => {
        const suffix = prev.length > 0 && !prev.endsWith(" ") ? " @username" : "@username";
        return (prev + suffix).slice(0, 240);
      });
    }
  }

  async function handleCronAction(mode: "dry" | "live") {
    if (
      mode === "live" &&
      !confirm("Run the daily reminder cron right now? Eligible subscribers and due scheduled broadcasts will be sent immediately.")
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
            `Cron finished: ${r.sent ?? 0} daily sent, ${r.expired ?? 0} expired, ${r.failed ?? 0} failed. Scheduled broadcasts sent: ${r.scheduledBroadcasts?.sentBroadcasts ?? 0} (${r.scheduledBroadcasts?.deliveredDevices ?? 0} devices). Leagues: ${r.leagues?.sent ?? 0}, Friend Streaks: ${r.friendStreaks?.sent ?? 0}.`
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
        setBroadcastFeedback({ tone: "ok", text: "Test notification sent to this device." });
      } else {
        setBroadcastFeedback({ tone: "error", text: json.error || "Test notification failed." });
      }
    } catch {
      setBroadcastFeedback({ tone: "error", text: "Network error while sending test." });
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
      const audienceLabel = audience === "registered" ? "registered members" : "all push subscribers";
      const tokenNote = usesUsernameToken
        ? `\nPersonalization: @username (fallback: "${fallbackName.trim() || DEFAULT_FALLBACK_NAME}")`
        : "";
      if (
        !confirm(
          `Send this push notification now to ${audienceLabel}?\n\nTitle: ${title.trim()}\nMessage: ${body.trim()}${tokenNote}`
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
        setBroadcastFeedback({
          tone: "info",
          text: `Preview: ${json.targeted} device(s) across ${json.uniqueUsers} member(s) would receive this right now (${json.quietSkipped} skipped for quiet hours).`,
        });
      } else {
        setBroadcastFeedback({
          tone: "ok",
          text: `Broadcast sent: ${json.sent} delivered, ${json.expired} expired, ${json.failed} failed (${json.quietSkipped} skipped for quiet hours).`,
        });
        loadOverview();
      }
    } catch {
      setBroadcastFeedback({ tone: "error", text: "Network error while sending broadcast." });
    } finally {
      setBroadcastBusy(null);
    }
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

    setBroadcastBusy("schedule");
    setBroadcastFeedback(null);
    try {
      const res = await fetch("/api/admin/push", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "schedule_broadcast",
          title,
          body,
          url,
          audience,
          includePaused,
          respectQuietHours,
          fallbackName,
          scheduledFor: parsedDate.toISOString(),
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setBroadcastFeedback({ tone: "error", text: json.error || "Could not schedule broadcast." });
        return;
      }

      setBroadcastFeedback({
        tone: "ok",
        text: `Scheduled for ${formatTime(json.item.scheduledFor)}. It will dispatch automatically via the 5-minute reminder cron.`,
      });
      setScheduledForLocal(defaultScheduledLocalValue());
      loadOverview();
    } catch {
      setBroadcastFeedback({ tone: "error", text: "Network error while scheduling broadcast." });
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
          text: `Sent scheduled broadcast early: ${json.sent} delivered, ${json.expired} expired, ${json.failed} failed.`,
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

  return (
    <div className="space-y-6">
      {/* Fleet Sync Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs" style={{ color: "var(--text-dim)" }}>
          Inspect daily reminder delivery health, personalize pushes with <code className="font-mono">@username</code>, or schedule broadcasts for any time of day.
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
              {fleet.registeredMembersReachable}
              <span className="text-sm font-normal ml-1" style={{ color: "var(--text-mute)" }}>
                / {fleet.registeredMembersTotal}
              </span>
            </div>
            <div className="text-[11px] font-mono mt-1 tabular-nums" style={{ color: "var(--text-mute)" }}>
              {fleet.registeredMembersReachableWithPaused} including auto-paused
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
                <span style={{ color: "var(--text-mute)" }}>VAPID Keys</span>
                <span style={{ color: data?.vapidConfigured ? "var(--olive)" : "var(--red)" }}>
                  {data?.vapidConfigured ? "Ready" : "Missing"}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span style={{ color: "var(--text-mute)" }}>CRON_SECRET</span>
                <span style={{ color: data?.cronSecretConfigured ? "var(--olive)" : "var(--red)" }}>
                  {data?.cronSecretConfigured ? "Ready" : "Missing"}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span style={{ color: "var(--text-mute)" }}>Scheduler</span>
                <span style={{ color: "var(--olive)" }}>Every 5m</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Broadcast Composer */}
      <div className="surface border rounded-2xl p-6 space-y-5" style={{ borderColor: "var(--border-dim)" }}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="font-serif text-base font-bold">Broadcast &amp; Scheduled Push</h3>
            <p className="text-xs mt-0.5" style={{ color: "var(--text-dim)" }}>
              Send now or schedule for later. Use <code className="font-mono">@username</code> anywhere in the title or message to personalize per scholar.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => {
                  setTitle(preset.title);
                  setBody(preset.body);
                  setUrl(preset.url);
                  setBroadcastFeedback(null);
                }}
                className="px-2.5 py-1 rounded-lg border text-[11px] font-mono hover:bg-[var(--bg-input)] transition-colors cursor-pointer"
                style={{ borderColor: "var(--border-dim)", color: "var(--olive)" }}
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left: Form */}
          <div className="lg:col-span-2 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-mono uppercase mb-1.5" style={{ color: "var(--text-mute)" }}>
                  Audience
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
                    Registered Members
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
                    All Subscribers
                  </button>
                </div>
              </div>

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
                  Notification Title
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
                    {title.length} / 90
                  </span>
                </div>
              </div>
              <input
                id="broadcast-title"
                type="text"
                maxLength={90}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Hey @username, got 90 seconds?"
                className="w-full px-3.5 py-2.5 rounded-xl border text-sm focus:outline-none focus:ring-1 focus:ring-[var(--olive)]"
                style={{ borderColor: "var(--border-dim)", background: "var(--bg-input)", color: "var(--text)" }}
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5 gap-2">
                <label htmlFor="broadcast-body" className="text-[11px] font-mono uppercase" style={{ color: "var(--text-mute)" }}>
                  Message Body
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
                  <span className="text-[10px] font-mono tabular-nums" style={{ color: "var(--text-mute)" }}>
                    {body.length} / 240
                  </span>
                </div>
              </div>
              <textarea
                id="broadcast-body"
                rows={3}
                maxLength={240}
                value={body}
                onChange={(e) => setBody(e.target.value)}
                placeholder="Write a concise, clear invitation back into Fey..."
                className="w-full px-3.5 py-2.5 rounded-xl border text-sm focus:outline-none focus:ring-1 focus:ring-[var(--olive)] resize-none"
                style={{ borderColor: "var(--border-dim)", background: "var(--bg-input)", color: "var(--text)" }}
              />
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

            <div className="flex flex-wrap items-center gap-5 text-xs">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={includePaused}
                  onChange={(e) => setIncludePaused(e.target.checked)}
                  className="accent-[var(--olive)]"
                />
                <span style={{ color: "var(--text-dim)" }}>Include auto-paused devices (re-engagement)</span>
              </label>

              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={respectQuietHours}
                  onChange={(e) => setRespectQuietHours(e.target.checked)}
                  className="accent-[var(--olive)]"
                />
                <span style={{ color: "var(--text-dim)" }}>Respect quiet hours (22:00–08:00)</span>
              </label>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={handleTestToSelf}
                disabled={broadcastBusy !== null}
                className="px-3.5 py-2.5 rounded-xl border text-xs font-mono font-semibold hover:bg-[var(--bg-input)] transition-colors cursor-pointer disabled:opacity-50"
                style={{ borderColor: "var(--border-dim)", color: "var(--text)" }}
              >
                {broadcastBusy === "test" ? "Sending test..." : "Send Test to My Device"}
              </button>

              <button
                type="button"
                onClick={() => handleBroadcast(true)}
                disabled={broadcastBusy !== null}
                className="px-3.5 py-2.5 rounded-xl border text-xs font-mono font-semibold hover:bg-[var(--bg-input)] transition-colors cursor-pointer disabled:opacity-50"
                style={{ borderColor: "var(--border-dim)", color: "var(--olive)" }}
              >
                {broadcastBusy === "preview" ? "Counting..." : "Preview Recipient Count"}
              </button>

              {deliveryMode === "now" ? (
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
                  <CalendarClock size={13} />
                  <span>{broadcastBusy === "schedule" ? "Scheduling..." : "Schedule Broadcast"}</span>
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

          {/* Right: Live Push Preview (Dual preview when @username is active) */}
          <div className="space-y-3">
            <div className="text-[11px] font-mono uppercase" style={{ color: "var(--text-mute)" }}>
              {usesUsernameToken ? "Live Personalized Preview" : "Notification Preview"}
            </div>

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
                Opens: {url.trim().startsWith("/") ? url.trim() : "/"}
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

            <p className="text-[11px] leading-relaxed" style={{ color: "var(--text-mute)" }}>
              Web Push delivers to devices with notifications enabled. Guests or default &ldquo;Scholar&rdquo; profiles automatically receive your neutral fallback.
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
                    <span className="px-2 py-0.5 rounded-md bg-[var(--bg-input)] text-[var(--text-dim)] capitalize">
                      {item.audience === "registered" ? "Registered" : "All Subscribers"}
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
                    <span className="font-medium truncate" style={{ color: "var(--text)" }}>
                      {item.title}
                    </span>
                  </div>
                  <div className="text-[11px] font-mono tabular-nums" style={{ color: "var(--text-mute)" }}>
                    {item.status === "sent" && item.resultSummary
                      ? `${item.resultSummary.sent} sent · ${formatTime(item.sentAt)}`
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
