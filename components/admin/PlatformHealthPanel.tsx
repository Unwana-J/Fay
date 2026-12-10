"use client";

import { Bell, BookOpen, Flame, Link2, Radio } from "lucide-react";
import type { PlatformHealthSummary } from "@/lib/admin-engagement";

function formatRelativeTime(iso: string | null): string {
  if (!iso) return "No sends logged";
  const ts = new Date(iso).getTime();
  if (!Number.isFinite(ts)) return "—";
  const diffMin = Math.floor((Date.now() - ts) / 60000);
  if (diffMin < 1) return "Just now";
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  return `${diffDays}d ago`;
}

export default function PlatformHealthPanel({
  health,
}: {
  health: PlatformHealthSummary | null | undefined;
}) {
  if (!health) return null;

  const totalLiveGames =
    health.liveGames.activeTriviaLeagues +
    health.liveGames.activeQuantLeagues +
    health.liveGames.activeArticulateRooms;

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div>
          <h3 className="font-serif text-base font-bold">Social, Retention &amp; System Health</h3>
          <p className="text-xs" style={{ color: "var(--text-dim)" }}>
            Live telemetry across Classrooms, Friend Streaks, Web Push reminders, and first-party share links.
          </p>
        </div>
        <span
          className="inline-flex items-center gap-1.5 text-[11px] font-mono px-2.5 py-1 rounded-lg border"
          style={{ borderColor: "var(--border-dim)", color: "var(--olive)" }}
        >
          <Radio size={12} />
          <span>
            {totalLiveGames} live {totalLiveGames === 1 ? "game" : "games"} (
            {health.liveGames.activeTriviaLeagues} Trivia · {health.liveGames.activeQuantLeagues} Quant ·{" "}
            {health.liveGames.activeArticulateRooms} Articulate)
          </span>
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* 1. Classrooms */}
        <div
          className="surface border rounded-2xl p-5 flex flex-col justify-between"
          style={{ borderColor: "var(--border-dim)" }}
        >
          <div>
            <div
              className="flex items-center justify-between text-xs font-mono uppercase mb-2"
              style={{ color: "var(--text-mute)" }}
            >
              <span>Classrooms</span>
              <BookOpen size={14} style={{ color: "var(--olive)" }} />
            </div>
            <div className="flex items-baseline gap-2">
              <span className="font-mono text-3xl font-bold" style={{ color: "var(--text)" }}>
                {health.classrooms.total.toLocaleString()}
              </span>
              <span className="text-xs font-mono" style={{ color: "var(--text-mute)" }}>
                ({health.classrooms.active} active)
              </span>
            </div>
          </div>

          <div
            className="space-y-1.5 pt-3 mt-3 border-t text-[11px] font-mono"
            style={{ borderColor: "var(--border-dim)" }}
          >
            <div className="flex items-center justify-between">
              <span style={{ color: "var(--text-mute)" }}>Voice Takes</span>
              <span className="font-bold">
                {health.classrooms.submissions.toLocaleString()} ({health.classrooms.takesInRange} in range)
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span style={{ color: "var(--text-mute)" }}>Public / Speakers</span>
              <span className="font-bold">
                {health.classrooms.publicCount} public · {health.classrooms.uniqueSpeakers} speakers
              </span>
            </div>
          </div>
        </div>

        {/* 2. Friend Streaks */}
        <div
          className="surface border rounded-2xl p-5 flex flex-col justify-between"
          style={{ borderColor: "var(--border-dim)" }}
        >
          <div>
            <div
              className="flex items-center justify-between text-xs font-mono uppercase mb-2"
              style={{ color: "var(--text-mute)" }}
            >
              <span>Friend Streaks</span>
              <Flame size={14} style={{ color: "var(--gold)" }} />
            </div>
            <div className="flex items-baseline gap-2">
              <span className="font-mono text-3xl font-bold" style={{ color: "var(--gold)" }}>
                {health.friendStreaks.active.toLocaleString()}
              </span>
              <span className="text-xs font-mono" style={{ color: "var(--text-mute)" }}>
                active pacts
              </span>
            </div>
          </div>

          <div
            className="space-y-1.5 pt-3 mt-3 border-t text-[11px] font-mono"
            style={{ borderColor: "var(--border-dim)" }}
          >
            <div className="flex items-center justify-between">
              <span style={{ color: "var(--text-mute)" }}>Pending / Completed</span>
              <span className="font-bold">
                {health.friendStreaks.pending} pending · {health.friendStreaks.completed} done
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span style={{ color: "var(--text-mute)" }}>Best Streak / Nudges</span>
              <span className="font-bold">
                {health.friendStreaks.longestEver}d max · {health.friendStreaks.nudgedToday} today
              </span>
            </div>
          </div>
        </div>

        {/* 3. Web Push & Cron Health */}
        <div
          className="surface border rounded-2xl p-5 flex flex-col justify-between"
          style={{ borderColor: "var(--border-dim)" }}
        >
          <div>
            <div
              className="flex items-center justify-between text-xs font-mono uppercase mb-2"
              style={{ color: "var(--text-mute)" }}
            >
              <span>Push &amp; Reminders</span>
              <Bell size={14} style={{ color: "var(--olive)" }} />
            </div>
            <div className="flex items-baseline gap-2">
              <span className="font-mono text-3xl font-bold" style={{ color: "var(--olive)" }}>
                {health.push.activeDevices.toLocaleString()}
              </span>
              <span className="text-xs font-mono" style={{ color: "var(--text-mute)" }}>
                / {health.push.totalDevices} devices
              </span>
            </div>
          </div>

          <div
            className="space-y-1.5 pt-3 mt-3 border-t text-[11px] font-mono"
            style={{ borderColor: "var(--border-dim)" }}
          >
            <div className="flex items-center justify-between">
              <span style={{ color: "var(--text-mute)" }}>Last Push / 24h</span>
              <span className="font-bold">
                {formatRelativeTime(health.push.lastSentIso)} ({health.push.sentLast24h})
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span style={{ color: "var(--text-mute)" }}>Paused / 3+ Ignored</span>
              <span className="font-bold">
                {health.push.pausedDevices} paused · {health.push.highIgnoreDevices} quiet
              </span>
            </div>
          </div>
        </div>

        {/* 4. First-Party Short Links */}
        <div
          className="surface border rounded-2xl p-5 flex flex-col justify-between"
          style={{ borderColor: "var(--border-dim)" }}
        >
          <div>
            <div
              className="flex items-center justify-between text-xs font-mono uppercase mb-2"
              style={{ color: "var(--text-mute)" }}
            >
              <span>Short Links (/s)</span>
              <Link2 size={14} style={{ color: "var(--olive)" }} />
            </div>
            <div className="flex items-baseline gap-2">
              <span className="font-mono text-3xl font-bold" style={{ color: "var(--text)" }}>
                {health.shortLinks.total.toLocaleString()}
              </span>
              <span className="text-xs font-mono" style={{ color: "var(--text-mute)" }}>
                ({health.shortLinks.inRange} in range)
              </span>
            </div>
          </div>

          <div
            className="pt-3 mt-3 border-t flex flex-wrap gap-1.5 text-[10px] font-mono"
            style={{ borderColor: "var(--border-dim)" }}
          >
            {health.shortLinks.byTarget.length === 0 ? (
              <span style={{ color: "var(--text-mute)" }}>No short links created yet</span>
            ) : (
              health.shortLinks.byTarget.map((t) => (
                <span
                  key={t.label}
                  className="px-2 py-0.5 rounded border"
                  style={{ borderColor: "var(--border-dim)", color: "var(--text-dim)" }}
                >
                  {t.label}: <strong>{t.count}</strong>
                </span>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
