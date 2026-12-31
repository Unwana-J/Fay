"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Check,
  Copy,
  ExternalLink,
  Landmark,
  RefreshCw,
  Share2,
  TrendingUp,
  UserPlus,
  Users,
} from "lucide-react";
import type { AdminRange } from "@/lib/admin-engagement";
import type { CampaignAnalyticsPayload } from "@/app/api/admin/campaigns/route";

interface AdminCampaignsTabProps {
  range: AdminRange;
  onRangeChange: (next: AdminRange) => void;
  isBannerLive: boolean;
  isTogglingBanner: boolean;
  onToggleBanner: (nextEnabled: boolean) => void;
  refreshSignal: number;
}

const CHANNEL_LABELS: Record<string, string> = {
  whatsapp: "WhatsApp",
  x: "X (Twitter)",
  copy_link: "Copy Link",
  story: "Status / Story (9:16)",
  landscape: "Wide Card (1200×630)",
};

const SOURCE_LABELS: Record<string, string> = {
  direct: "Direct / Parlor",
  challenge_link: "Friend Challenge Links (?c=)",
  whatsapp: "UTM: WhatsApp",
  twitter: "UTM: X / Twitter",
  x: "UTM: X / Twitter",
  linkedin: "UTM: LinkedIn",
  instagram: "UTM: Instagram",
};

export default function AdminCampaignsTab({
  range,
  onRangeChange,
  isBannerLive,
  isTogglingBanner,
  onToggleBanner,
  refreshSignal,
}: AdminCampaignsTabProps) {
  const [data, setData] = useState<CampaignAnalyticsPayload | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [copiedSummary, setCopiedSummary] = useState<boolean>(false);
  const [manualTick, setManualTick] = useState<number>(0);

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/admin/campaigns?campaign=politician_2027&range=${range}`, {
      cache: "no-store",
    })
      .then(async (res) => {
        const json = await res.json();
        if (cancelled) return;
        if (!res.ok || !json?.success) {
          setError(json?.error || "Failed to load campaign metrics.");
          return;
        }
        setError(null);
        setData(json.campaign as CampaignAnalyticsPayload);
      })
      .catch(() => {
        if (!cancelled) {
          setError("Network error while fetching campaign performance.");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [range, refreshSignal, manualTick]);

  function handleManualRefresh() {
    setLoading(true);
    setManualTick((t) => t + 1);
  }

  async function handleCopyStatsPost() {
    if (!data) return;
    const top3 = data.politicianBreakdown.filter((p) => p.count > 0).slice(0, 3);
    const lines =
      top3.length > 0
        ? top3.map((p, i) => `${i + 1}. ${p.name} — ${p.pct}%`).join("\n")
        : "No completions recorded yet.";
    const post = `Live Fey Campaign Stats (${data.totals.completions} Nigerians tested so far):\n\nTop Matches:\n${lines}\n\nTake the 12-question test & see who you match:\nhttps://fey.lokinlabs.com.ng/games/politician`;
    try {
      await navigator.clipboard.writeText(post);
      setCopiedSummary(true);
      setTimeout(() => setCopiedSummary(false), 2200);
    } catch {
      // Ignore clipboard failures
    }
  }

  const totals = data?.totals;
  const rates = data?.rates;

  const funnelSteps = totals
    ? [
        {
          label: "Landing Views",
          value: totals.views,
          pctOfViews: 100,
          sub: `${totals.uniqueVisitors} unique visitors`,
        },
        {
          label: "Started Quiz",
          value: totals.starts,
          pctOfViews: totals.views > 0 ? Math.round((totals.starts / totals.views) * 100) : 0,
          sub: `${rates?.startRate ?? 0}% of views`,
        },
        {
          label: "Completed All 12",
          value: totals.completions,
          pctOfViews: totals.views > 0 ? Math.round((totals.completions / totals.views) * 100) : 0,
          sub: `${rates?.completionRate ?? 0}% of starts`,
        },
        {
          label: "Shared Link",
          value: totals.shares,
          pctOfViews: totals.views > 0 ? Math.round((totals.shares / totals.views) * 100) : 0,
          sub: `${rates?.shareRate ?? 0}% of completions`,
        },
        {
          label: "Signed Up to Fey",
          value: totals.signups,
          pctOfViews: totals.views > 0 ? Math.round((totals.signups / totals.views) * 100) : 0,
          sub: `${rates?.signupRate ?? 0}% of completions`,
        },
        {
          label: "60s Manifesto Sprint",
          value: totals.manifestoSprints,
          pctOfViews:
            totals.views > 0
              ? Math.round((totals.manifestoSprints / totals.views) * 100)
              : 0,
          sub: `${rates?.sprintBridgeRate ?? 0}% of completions`,
        },
      ]
    : [];

  const maxDaily = Math.max(
    1,
    ...(data?.dailyTrend.map((d) => Math.max(d.completions, d.views)) ?? [1])
  );

  return (
    <div className="space-y-6">
      {/* Top Campaign Control Card */}
      <div
        className="rounded-3xl p-5 sm:p-6 surface border shadow-xs flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4"
        style={{ borderColor: "var(--border-dim)" }}
      >
        <div className="space-y-1.5">
          <div className="flex items-center gap-2 flex-wrap">
            <Landmark className="w-4 h-4" style={{ color: "var(--terra)" }} />
            <span
              className="text-[11px] font-semibold uppercase tracking-wider"
              style={{ color: "var(--olive-text)" }}
            >
              Campaign · politician_2027
            </span>
            <span
              className="px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold uppercase tracking-wider"
              style={{
                backgroundColor: isBannerLive
                  ? "rgba(68, 78, 44, 0.14)"
                  : "rgba(181, 58, 58, 0.12)",
                color: isBannerLive ? "var(--olive-text)" : "var(--red)",
              }}
            >
              {isBannerLive ? "Live in Parlor" : "Hidden in Parlor"}
            </span>
            {data && (
              <span
                className="px-2 py-0.5 rounded-full text-[10px] font-mono"
                style={{
                  backgroundColor: "rgba(166, 124, 30, 0.12)",
                  color: "var(--gold)",
                }}
              >
                {data.storageMode === "supabase" ? "Supabase Synced" : "In-Memory Buffer"}
              </span>
            )}
          </div>
          <h2 className="font-serif text-xl sm:text-2xl font-normal" style={{ color: "var(--text)" }}>
            Which Nigerian Politician Are You?
          </h2>
          <p className="text-xs sm:text-sm" style={{ color: "var(--text-dim)" }}>
            Track funnel drop-off, WhatsApp &amp; X virality, match distribution, and Fey account conversions.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {/* Range Pills */}
          <div
            className="inline-flex rounded-xl p-1 border"
            style={{ borderColor: "var(--border-dim)", backgroundColor: "var(--bg)" }}
          >
            {(["7d", "30d", "all"] as AdminRange[]).map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => onRangeChange(r)}
                className="px-2.5 py-1 rounded-lg text-xs font-mono font-semibold uppercase cursor-pointer transition-colors"
                style={{
                  backgroundColor: range === r ? "var(--olive)" : "transparent",
                  color: range === r ? "#FAF8F2" : "var(--text-dim)",
                }}
              >
                {r}
              </button>
            ))}
          </div>

          <button
            type="button"
            disabled={isTogglingBanner}
            onClick={() => onToggleBanner(!isBannerLive)}
            className="px-3.5 py-2 rounded-xl text-xs font-semibold border cursor-pointer disabled:opacity-50"
            style={{
              borderColor: isBannerLive ? "rgba(181, 58, 58, 0.35)" : "var(--olive)",
              color: isBannerLive ? "var(--red)" : "#FAF8F2",
              backgroundColor: isBannerLive ? "rgba(181, 58, 58, 0.06)" : "var(--olive)",
            }}
          >
            {isBannerLive ? "Hide from Parlor" : "Publish to Parlor"}
          </button>

          <Link
            href="/games/politician"
            target="_blank"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border"
            style={{
              borderColor: "var(--border-dim)",
              color: "var(--text)",
              backgroundColor: "var(--bg)",
            }}
          >
            Open
            <ExternalLink className="w-3.5 h-3.5" />
          </Link>

          <button
            type="button"
            onClick={handleManualRefresh}
            disabled={loading}
            className="p-2 rounded-xl border cursor-pointer disabled:opacity-50"
            style={{ borderColor: "var(--border-dim)", color: "var(--text-dim)" }}
            title="Refresh campaign metrics"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
          </button>
        </div>
      </div>

      {/* Migration Notice (only shown if Supabase table hasn't been created yet) */}
      {data?.tableMissing && (
        <div
          className="rounded-2xl p-4 border text-xs leading-relaxed"
          style={{
            borderColor: "rgba(166, 124, 30, 0.4)",
            backgroundColor: "rgba(166, 124, 30, 0.08)",
            color: "var(--text)",
          }}
        >
          <strong>Database table not created yet:</strong> Showing live in-memory events for this server instance. Run{" "}
          <code className="px-1.5 py-0.5 rounded bg-black/5 font-mono">
            supabase/migrations/20261231_campaign_events.sql
          </code>{" "}
          in your Supabase SQL Editor to persist campaign telemetry permanently.
        </div>
      )}

      {error && (
        <div
          className="rounded-2xl p-4 border text-xs font-medium"
          style={{
            borderColor: "rgba(181, 58, 58, 0.35)",
            backgroundColor: "rgba(181, 58, 58, 0.08)",
            color: "var(--red)",
          }}
        >
          {error}
        </div>
      )}

      {/* 4 Headline KPI Cards */}
      {totals && rates && (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div
              className="rounded-2xl p-4 sm:p-5 surface border space-y-1.5"
              style={{ borderColor: "var(--border-dim)" }}
            >
              <div className="flex items-center justify-between text-xs" style={{ color: "var(--text-dim)" }}>
                <span>Completions</span>
                <TrendingUp className="w-4 h-4" style={{ color: "var(--olive)" }} />
              </div>
              <p className="font-serif text-3xl font-normal tabular-nums" style={{ color: "var(--text)" }}>
                {totals.completions.toLocaleString()}
              </p>
              <p className="text-xs" style={{ color: "var(--olive-text)" }}>
                {rates.completionRate}% of {totals.starts.toLocaleString()} starts
              </p>
            </div>

            <div
              className="rounded-2xl p-4 sm:p-5 surface border space-y-1.5"
              style={{ borderColor: "var(--border-dim)" }}
            >
              <div className="flex items-center justify-between text-xs" style={{ color: "var(--text-dim)" }}>
                <span>Fey Signups</span>
                <UserPlus className="w-4 h-4" style={{ color: "var(--terra)" }} />
              </div>
              <p className="font-serif text-3xl font-normal tabular-nums" style={{ color: "var(--text)" }}>
                {totals.signups.toLocaleString()}
              </p>
              <p className="text-xs" style={{ color: "var(--terra)" }}>
                {rates.signupRate}% conversion · {totals.captureSkips} skipped
              </p>
            </div>

            <div
              className="rounded-2xl p-4 sm:p-5 surface border space-y-1.5"
              style={{ borderColor: "var(--border-dim)" }}
            >
              <div className="flex items-center justify-between text-xs" style={{ color: "var(--text-dim)" }}>
                <span>Shares &amp; Cards</span>
                <Share2 className="w-4 h-4" style={{ color: "var(--gold)" }} />
              </div>
              <p className="font-serif text-3xl font-normal tabular-nums" style={{ color: "var(--text)" }}>
                {(totals.shares + totals.cardExports).toLocaleString()}
              </p>
              <p className="text-xs" style={{ color: "var(--text-dim)" }}>
                {totals.shares} link shares ({rates.shareRate}%) · {totals.cardExports} PNG cards
              </p>
            </div>

            <div
              className="rounded-2xl p-4 sm:p-5 surface border space-y-1.5"
              style={{ borderColor: "var(--border-dim)" }}
            >
              <div className="flex items-center justify-between text-xs" style={{ color: "var(--text-dim)" }}>
                <span>Challenge Visits</span>
                <Users className="w-4 h-4" style={{ color: "var(--olive)" }} />
              </div>
              <p className="font-serif text-3xl font-normal tabular-nums" style={{ color: "var(--text)" }}>
                {totals.challengeVisits.toLocaleString()}
              </p>
              <p className="text-xs" style={{ color: "var(--text-dim)" }}>
                {rates.challengeLiftRatio}x visits per share · {totals.uniqueVisitors} unique
              </p>
            </div>
          </div>

          {/* Main 2-Column Analytics Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Conversion Funnel */}
            <div
              className="rounded-3xl p-5 sm:p-6 surface border space-y-4"
              style={{ borderColor: "var(--border-dim)" }}
            >
              <div className="flex items-center justify-between">
                <h3
                  className="text-xs font-semibold uppercase tracking-wider"
                  style={{ color: "var(--olive-text)" }}
                >
                  Campaign Conversion Funnel
                </h3>
                <span className="text-[11px] font-mono" style={{ color: "var(--text-dim)" }}>
                  {totals.views} total views
                </span>
              </div>

              <div className="space-y-3">
                {funnelSteps.map((step) => (
                  <div key={step.label} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium" style={{ color: "var(--text)" }}>
                        {step.label}
                      </span>
                      <span className="font-mono tabular-nums" style={{ color: "var(--text-dim)" }}>
                        <strong style={{ color: "var(--text)" }}>{step.value.toLocaleString()}</strong> · {step.sub}
                      </span>
                    </div>
                    <div
                      className="h-2 rounded-full overflow-hidden"
                      style={{ backgroundColor: "rgba(68, 78, 44, 0.12)" }}
                    >
                      <div
                        className="h-full rounded-full transition-all duration-500"
                        style={{
                          width: `${Math.max(step.value > 0 ? 4 : 0, Math.min(100, step.pctOfViews))}%`,
                          backgroundColor:
                            step.label === "Signed Up to Fey"
                              ? "var(--terra)"
                              : "var(--olive)",
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Politician Match Distribution + 1-Click Stats Post */}
            <div
              className="rounded-3xl p-5 sm:p-6 surface border space-y-4"
              style={{ borderColor: "var(--border-dim)" }}
            >
              <div className="flex items-center justify-between gap-2">
                <h3
                  className="text-xs font-semibold uppercase tracking-wider"
                  style={{ color: "var(--olive-text)" }}
                >
                  Match Distribution (10 Personas)
                </h3>
                <button
                  type="button"
                  onClick={handleCopyStatsPost}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer"
                  style={{
                    borderColor: "var(--border-dim)",
                    color: "var(--text)",
                    backgroundColor: "var(--bg)",
                  }}
                >
                  {copiedSummary ? (
                    <Check className="w-3 h-3" style={{ color: "var(--olive)" }} />
                  ) : (
                    <Copy className="w-3 h-3" />
                  )}
                  {copiedSummary ? "Copied Post" : "Copy Stats Post"}
                </button>
              </div>

              <div className="space-y-2.5">
                {data.politicianBreakdown.map((pol) => (
                  <div key={pol.id} className="flex items-center gap-3">
                    <div
                      className="w-7 h-7 rounded-full shrink-0 flex items-center justify-center font-serif text-[11px] font-bold"
                      style={{ backgroundColor: pol.accentColor, color: "#FAF8F2" }}
                    >
                      {pol.initials}
                    </div>
                    <div className="flex-1 min-w-0 space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium truncate" style={{ color: "var(--text)" }}>
                          {pol.name}
                        </span>
                        <span className="font-mono text-[11px] tabular-nums shrink-0" style={{ color: "var(--text-dim)" }}>
                          {pol.count} ({pol.pct}%)
                        </span>
                      </div>
                      <div
                        className="h-1.5 rounded-full overflow-hidden"
                        style={{ backgroundColor: "rgba(68, 78, 44, 0.1)" }}
                      >
                        <div
                          className="h-full rounded-full transition-all duration-500"
                          style={{
                            width: `${pol.pct}%`,
                            backgroundColor: pol.accentColor,
                          }}
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Bottom Row: Traffic Sources, Share Channels, Daily Trend */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {/* Traffic Sources */}
            <div
              className="rounded-3xl p-5 surface border space-y-3"
              style={{ borderColor: "var(--border-dim)" }}
            >
              <h3
                className="text-xs font-semibold uppercase tracking-wider"
                style={{ color: "var(--olive-text)" }}
              >
                Traffic Sources
              </h3>
              {data.sources.length === 0 ? (
                <p className="text-xs" style={{ color: "var(--text-dim)" }}>
                  No visits recorded in this range yet.
                </p>
              ) : (
                <div className="space-y-2">
                  {data.sources.map((item) => (
                    <div key={item.source} className="flex items-center justify-between text-xs">
                      <span style={{ color: "var(--text)" }}>
                        {SOURCE_LABELS[item.source] || item.source}
                      </span>
                      <span className="font-mono font-semibold tabular-nums" style={{ color: "var(--olive-text)" }}>
                        {item.count}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Share Channels & Card Formats */}
            <div
              className="rounded-3xl p-5 surface border space-y-3"
              style={{ borderColor: "var(--border-dim)" }}
            >
              <h3
                className="text-xs font-semibold uppercase tracking-wider"
                style={{ color: "var(--olive-text)" }}
              >
                Shares &amp; Card Exports
              </h3>
              {data.shareChannels.length === 0 && data.cardFormats.length === 0 ? (
                <p className="text-xs" style={{ color: "var(--text-dim)" }}>
                  No shares or PNG exports recorded yet.
                </p>
              ) : (
                <div className="space-y-2">
                  {data.shareChannels.map((item) => (
                    <div key={`share-${item.channel}`} className="flex items-center justify-between text-xs">
                      <span style={{ color: "var(--text)" }}>
                        {CHANNEL_LABELS[item.channel] || item.channel}
                      </span>
                      <span className="font-mono font-semibold tabular-nums" style={{ color: "var(--terra)" }}>
                        {item.count}
                      </span>
                    </div>
                  ))}
                  {data.cardFormats.map((item) => (
                    <div key={`fmt-${item.format}`} className="flex items-center justify-between text-xs">
                      <span style={{ color: "var(--text-dim)" }}>
                        {CHANNEL_LABELS[item.format] || item.format}
                      </span>
                      <span className="font-mono font-semibold tabular-nums" style={{ color: "var(--gold)" }}>
                        {item.count}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* 14-Day Daily Activity */}
            <div
              className="rounded-3xl p-5 surface border space-y-3"
              style={{ borderColor: "var(--border-dim)" }}
            >
              <div className="flex items-center justify-between">
                <h3
                  className="text-xs font-semibold uppercase tracking-wider"
                  style={{ color: "var(--olive-text)" }}
                >
                  Last 14 Days
                </h3>
                <span className="text-[10px] font-mono" style={{ color: "var(--text-dim)" }}>
                  Completions
                </span>
              </div>
              <div className="h-28 flex items-end gap-1 pt-2">
                {data.dailyTrend.map((day) => {
                  const h = Math.round((day.completions / maxDaily) * 100);
                  return (
                    <div
                      key={day.date}
                      className="flex-1 flex flex-col items-center justify-end h-full group"
                      title={`${day.date}: ${day.views} views, ${day.completions} completions, ${day.signups} signups`}
                    >
                      <div
                        className="w-full rounded-t-md transition-all"
                        style={{
                          height: `${Math.max(day.completions > 0 ? 12 : 4, h)}%`,
                          backgroundColor:
                            day.completions > 0
                              ? "var(--terra)"
                              : "rgba(68, 78, 44, 0.14)",
                        }}
                      />
                    </div>
                  );
                })}
              </div>
              <div className="flex items-center justify-between text-[10px] font-mono" style={{ color: "var(--text-dim)" }}>
                <span>{data.dailyTrend[0]?.date.slice(5)}</span>
                <span>{data.dailyTrend[data.dailyTrend.length - 1]?.date.slice(5)}</span>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
