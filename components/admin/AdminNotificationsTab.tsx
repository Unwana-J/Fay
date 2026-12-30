"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Bell,
  CheckCircle2,
  Play,
  RefreshCw,
  RotateCcw,
  Send,
  Smartphone,
  Users,
  AlertTriangle,
} from "lucide-react";
import { getStoredPushEndpoint } from "@/lib/push-notifications";

interface AdminPushOverview {
  serverNowUtc: string;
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
    id: "new-year-2027",
    label: "New Year 2027",
    title: "A sharper year starts with 90 seconds",
    body: "Make clear thinking one of your 2027 habits. Pick one topic and explain it in your own words today.",
    url: "/",
  },
  {
    id: "parlor-return",
    label: "Parlor Challenge",
    title: "Ready for a quick round?",
    body: "Start the year sharp — jump into Trivia or Quant Arena and challenge a friend today.",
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

export default function AdminNotificationsTab() {
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<AdminPushOverview | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Cron action state
  const [cronBusy, setCronBusy] = useState<"dry" | "live" | "resume" | null>(null);
  const [cronOutput, setCronOutput] = useState<string | null>(null);

  // Broadcast composer state (pre-filled with New Year 2027 preset)
  const [title, setTitle] = useState(PRESETS[0].title);
  const [body, setBody] = useState(PRESETS[0].body);
  const [url, setUrl] = useState(PRESETS[0].url);
  const [audience, setAudience] = useState<"registered" | "all">("registered");
  const [includePaused, setIncludePaused] = useState(true);
  const [respectQuietHours, setRespectQuietHours] = useState(true);

  const [broadcastBusy, setBroadcastBusy] = useState<"test" | "preview" | "send" | null>(null);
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

  async function handleCronAction(mode: "dry" | "live") {
    if (
      mode === "live" &&
      !confirm("Run the daily reminder cron right now? Eligible subscribers will receive their daily reminder immediately.")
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
            `Dry-run complete: scanned ${r.scanned} active device(s), ${plannedCount} ready to send now (${r.pausedRows} auto-paused, ${r.disabledRows} disabled). Leagues planned: ${r.leagues?.planned ?? 0}, Friend Streaks planned: ${r.friendStreaks?.planned ?? 0}.`
          );
        } else {
          setCronOutput(
            `Cron finished: ${r.sent ?? 0} sent, ${r.expired ?? 0} expired, ${r.failed ?? 0} failed (scanned ${r.scanned} active device(s)). Leagues sent: ${r.leagues?.sent ?? 0}, Friend Streaks sent: ${r.friendStreaks?.sent ?? 0}.`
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
      if (
        !confirm(
          `Send this push notification now to ${audienceLabel}?\n\nTitle: ${title.trim()}\nMessage: ${body.trim()}`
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

  const fleet = data?.fleet;
  const diagEntries = Object.entries(data?.diagnostics ?? {});

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-serif text-xl font-bold">Notifications &amp; Daily Reminders</h2>
          <p className="text-xs mt-0.5" style={{ color: "var(--text-dim)" }}>
            Inspect daily reminder delivery health, trigger the reminder scheduler, or broadcast a message to members.
          </p>
        </div>
        <button
          type="button"
          onClick={loadOverview}
          disabled={loading}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-mono hover:bg-[var(--bg-input)] transition-colors cursor-pointer disabled:opacity-50"
          style={{ borderColor: "var(--border-dim)", color: "var(--text)" }}
        >
          <RefreshCw size={13} className={loading ? "animate-spin" : ""} />
          <span>Refresh</span>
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
            <div className="font-mono text-3xl font-bold" style={{ color: "var(--olive)" }}>
              {fleet.activeDevices}
            </div>
            <div className="text-[11px] font-mono mt-1" style={{ color: "var(--text-mute)" }}>
              {fleet.totalDevices} total · {fleet.pausedDevices} auto-paused · {fleet.disabledDevices} off
            </div>
          </div>

          <div className="surface border rounded-2xl p-5" style={{ borderColor: "var(--border-dim)" }}>
            <div className="flex items-center justify-between text-xs font-mono uppercase mb-2" style={{ color: "var(--text-mute)" }}>
              <span>Registered Reach</span>
              <Users size={14} style={{ color: "var(--olive)" }} />
            </div>
            <div className="font-mono text-3xl font-bold" style={{ color: "var(--text)" }}>
              {fleet.registeredMembersReachable}
              <span className="text-sm font-normal ml-1" style={{ color: "var(--text-mute)" }}>
                / {fleet.registeredMembersTotal}
              </span>
            </div>
            <div className="text-[11px] font-mono mt-1" style={{ color: "var(--text-mute)" }}>
              {fleet.registeredMembersReachableWithPaused} including auto-paused
            </div>
          </div>

          <div className="surface border rounded-2xl p-5" style={{ borderColor: "var(--border-dim)" }}>
            <div className="flex items-center justify-between text-xs font-mono uppercase mb-2" style={{ color: "var(--text-mute)" }}>
              <span>Last Daily Send</span>
              <Bell size={14} style={{ color: "var(--gold)" }} />
            </div>
            <div className="font-mono text-lg font-bold" style={{ color: "var(--text)" }}>
              {formatTime(fleet.lastDailySentIso)}
            </div>
            <div className="text-[11px] font-mono mt-1" style={{ color: "var(--text-mute)" }}>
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
            </div>
          </div>
        </div>
      )}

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

      {/* Broadcast Composer */}
      <div className="surface border rounded-2xl p-6 space-y-5" style={{ borderColor: "var(--border-dim)" }}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="font-serif text-base font-bold">Broadcast Push Notification</h3>
            <p className="text-xs mt-0.5" style={{ color: "var(--text-dim)" }}>
              Send a one-off announcement (such as a New Year re-engagement note) to members via Web Push. Does not reset daily reminder schedules.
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
              <div className="flex items-center justify-between mb-1.5">
                <label htmlFor="broadcast-title" className="text-[11px] font-mono uppercase" style={{ color: "var(--text-mute)" }}>
                  Notification Title
                </label>
                <span className="text-[10px] font-mono" style={{ color: "var(--text-mute)" }}>
                  {title.length} / 90
                </span>
              </div>
              <input
                id="broadcast-title"
                type="text"
                maxLength={90}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="A sharper year starts with 90 seconds"
                className="w-full px-3.5 py-2.5 rounded-xl border text-sm focus:outline-none focus:ring-1 focus:ring-[var(--olive)]"
                style={{ borderColor: "var(--border-dim)", background: "var(--bg-input)", color: "var(--text)" }}
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label htmlFor="broadcast-body" className="text-[11px] font-mono uppercase" style={{ color: "var(--text-mute)" }}>
                  Message Body
                </label>
                <span className="text-[10px] font-mono" style={{ color: "var(--text-mute)" }}>
                  {body.length} / 240
                </span>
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

          {/* Right: Live Push Preview */}
          <div className="space-y-3">
            <div className="text-[11px] font-mono uppercase" style={{ color: "var(--text-mute)" }}>
              Notification Preview
            </div>
            <div
              className="rounded-2xl border p-4 space-y-1.5 shadow-sm"
              style={{ borderColor: "var(--border-dim)", background: "var(--bg-input)" }}
            >
              <div className="flex items-center justify-between text-[11px] font-mono" style={{ color: "var(--text-mute)" }}>
                <span className="font-semibold" style={{ color: "var(--olive)" }}>
                  Fey
                </span>
                <span>now</span>
              </div>
              <div className="text-sm font-semibold leading-snug" style={{ color: "var(--text)" }}>
                {title.trim() || "Notification title"}
              </div>
              <div className="text-xs leading-relaxed" style={{ color: "var(--text-dim)" }}>
                {body.trim() || "Notification message body will appear here."}
              </div>
              <div className="text-[10px] font-mono pt-1" style={{ color: "var(--text-mute)" }}>
                Opens: {url.trim().startsWith("/") ? url.trim() : "/"}
              </div>
            </div>
            <p className="text-[11px] leading-relaxed" style={{ color: "var(--text-mute)" }}>
              Web Push delivers only to devices where notifications are enabled. Registered members without push enabled can still be reached by email once an email provider is connected.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
