"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Check,
  Copy,
  ExternalLink,
  Megaphone,
  RefreshCw,
  Share2,
  Sprout,
  TrendingUp,
  UserPlus,
  Users,
} from "lucide-react";
import type { AdminRange } from "@/lib/admin-engagement";
import type { FeatureFlags } from "@/lib/feature-flags";
import type { MultiCampaignAnalyticsResponse } from "@/app/api/admin/campaigns/route";

interface AdminCampaignsTabProps {
  range: AdminRange;
  onRangeChange: (next: AdminRange) => void;
  features: FeatureFlags;
  updatingFeatureKey: string | null;
  onToggleFeature: (
    key: keyof FeatureFlags,
    nextEnabled: boolean,
    campaignName: string
  ) => void;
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
  features,
  updatingFeatureKey,
  onToggleFeature,
  refreshSignal,
}: AdminCampaignsTabProps) {
  const [selectedSlug, setSelectedSlug] = useState<string>("");
  const [payload, setPayload] = useState<MultiCampaignAnalyticsResponse | null>(
    null
  );
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [copiedSummary, setCopiedSummary] = useState<boolean>(false);
  const [manualTick, setManualTick] = useState<number>(0);

  useEffect(() => {
    let cancelled = false;
    const params = new URLSearchParams({ range });
    if (selectedSlug) params.set("campaign", selectedSlug);

    fetch(`/api/admin/campaigns?${params.toString()}`, {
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
        setPayload(json.data as MultiCampaignAnalyticsResponse);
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
  }, [range, selectedSlug, refreshSignal, manualTick]);

  function handleSelectCampaign(slug: string) {
    if (slug === payload?.selected.campaignSlug) return;
    setLoading(true);
    setSelectedSlug(slug);
  }

  function handleManualRefresh() {
    setLoading(true);
    setManualTick((t) => t + 1);
  }

  const selected = payload?.selected ?? null;
  const rollup = payload?.rollup ?? null;
  const campaigns = payload?.campaigns ?? [];

  const isSelectedBannerLive = selected?.featureFlagKey
    ? Boolean(features?.[selected.featureFlagKey] ?? true)
    : selected?.status === "active";

  async function handleCopyStatsPost() {
    if (!selected) return;
    const top3 = selected.resultBreakdown
      .filter((r) => r.count > 0)
      .slice(0, 3);
    const lines =
      top3.length > 0
        ? top3.map((r, i) => `${i + 1}. ${r.name} — ${r.pct}%`).join("\n")
        : "No completions recorded yet.";
    const post = `Live Fey Stats — ${selected.name} (${selected.totals.completions} completed so far):\n\nTop Results:\n${lines}\n\nTry it & compare with friends:\n${selected.shareUrl}`;
    try {
      await navigator.clipboard.writeText(post);
      setCopiedSummary(true);
      setTimeout(() => setCopiedSummary(false), 2200);
    } catch {
      // Ignore clipboard failures
    }
  }

  const totals = selected?.totals;
  const rates = selected?.rates;

  const funnelSteps = totals
    ? [
        {
          label: "Landing Views",
          value: totals.views,
          pctOfViews: 100,
          sub: `${totals.uniqueVisitors} unique visitors`,
        },
        {
          label: "Started",
          value: totals.starts,
          pctOfViews:
            totals.views > 0
              ? Math.round((totals.starts / totals.views) * 100)
              : 0,
          sub: `${rates?.startRate ?? 0}% of views`,
        },
        {
          label: "Completed",
          value: totals.completions,
          pctOfViews:
            totals.views > 0
              ? Math.round((totals.completions / totals.views) * 100)
              : 0,
          sub: `${rates?.completionRate ?? 0}% of starts`,
        },
        {
          label: "Shared Link",
          value: totals.shares,
          pctOfViews:
            totals.views > 0
              ? Math.round((totals.shares / totals.views) * 100)
              : 0,
          sub: `${rates?.shareRate ?? 0}% of completions`,
        },
        {
          label: "Signed Up to Fey",
          value: totals.signups,
          pctOfViews:
            totals.views > 0
              ? Math.round((totals.signups / totals.views) * 100)
              : 0,
          sub: `${rates?.signupRate ?? 0}% of completions`,
        },
        {
          label: "Core Sprint Bridge",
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
    ...(selected?.dailyTrend.map((d) => Math.max(d.completions, d.views)) ?? [1])
  );

  return (
    <div className="space-y-6">
      {/* ── All-Campaigns Portfolio Rollup + Range Controls ── */}
      <div
        className="rounded-3xl p-5 sm:p-6 surface border shadow-xs space-y-4"
        style={{ borderColor: "var(--border-dim)" }}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 flex-wrap">
            <Megaphone className="w-4 h-4" style={{ color: "var(--olive)" }} />
            <span
              className="text-xs font-semibold uppercase tracking-wider"
              style={{ color: "var(--olive-text)" }}
            >
              Campaigns Portfolio ({rollup?.totalCampaigns ?? campaigns.length})
            </span>
            {payload && (
              <span
                className="px-2 py-0.5 rounded-full text-[10px] font-mono"
                style={{
                  backgroundColor: "rgba(166, 124, 30, 0.12)",
                  color: "var(--gold)",
                }}
              >
                {payload.storageMode === "supabase"
                  ? "Supabase Synced"
                  : "In-Memory Buffer"}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <div
              className="inline-flex rounded-xl p-1 border"
              style={{
                borderColor: "var(--border-dim)",
                backgroundColor: "var(--bg)",
              }}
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
              onClick={handleManualRefresh}
              disabled={loading}
              className="p-2 rounded-xl border cursor-pointer disabled:opacity-50"
              style={{
                borderColor: "var(--border-dim)",
                color: "var(--text-dim)",
              }}
              title="Refresh all campaigns"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
            </button>
          </div>
        </div>

        {/* All-Campaigns Summary Strip */}
        {rollup && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
            <div
              className="rounded-2xl px-4 py-3 border"
              style={{
                borderColor: "var(--border-dim)",
                backgroundColor: "var(--bg)",
              }}
            >
              <p className="text-[11px]" style={{ color: "var(--text-dim)" }}>
                Total Views
              </p>
              <p
                className="font-serif text-xl tabular-nums"
                style={{ color: "var(--text)" }}
              >
                {rollup.views.toLocaleString()}
              </p>
            </div>
            <div
              className="rounded-2xl px-4 py-3 border"
              style={{
                borderColor: "var(--border-dim)",
                backgroundColor: "var(--bg)",
              }}
            >
              <p className="text-[11px]" style={{ color: "var(--text-dim)" }}>
                Total Completions
              </p>
              <p
                className="font-serif text-xl tabular-nums"
                style={{ color: "var(--text)" }}
              >
                {rollup.completions.toLocaleString()}
              </p>
            </div>
            <div
              className="rounded-2xl px-4 py-3 border"
              style={{
                borderColor: "var(--border-dim)",
                backgroundColor: "var(--bg)",
              }}
            >
              <p className="text-[11px]" style={{ color: "var(--text-dim)" }}>
                Total Fey Signups
              </p>
              <p
                className="font-serif text-xl tabular-nums"
                style={{ color: "var(--terra)" }}
              >
                {rollup.signups.toLocaleString()}
              </p>
            </div>
            <div
              className="rounded-2xl px-4 py-3 border"
              style={{
                borderColor: "var(--border-dim)",
                backgroundColor: "var(--bg)",
              }}
            >
              <p className="text-[11px]" style={{ color: "var(--text-dim)" }}>
                Total Shares
              </p>
              <p
                className="font-serif text-xl tabular-nums"
                style={{ color: "var(--gold)" }}
              >
                {rollup.shares.toLocaleString()}
              </p>
            </div>
          </div>
        )}

        {/* Campaign Switcher Cards */}
        {campaigns.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 pt-1">
            {campaigns.map((camp) => {
              const isSelected = camp.slug === selected?.campaignSlug;
              const isLive = camp.featureFlagKey
                ? Boolean(features?.[camp.featureFlagKey] ?? true)
                : camp.status === "active";

              return (
                <button
                  key={camp.slug}
                  type="button"
                  onClick={() => handleSelectCampaign(camp.slug)}
                  className="text-left rounded-2xl p-4 border transition-all cursor-pointer space-y-2"
                  style={{
                    borderColor: isSelected
                      ? "var(--terra)"
                      : "var(--border-dim)",
                    backgroundColor: isSelected
                      ? "rgba(122, 28, 46, 0.05)"
                      : "var(--bg)",
                  }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className="text-[10px] font-mono font-semibold uppercase tracking-wider truncate"
                      style={{ color: "var(--text-dim)" }}
                    >
                      {camp.slug}
                    </span>
                    <span
                      className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold uppercase shrink-0"
                      style={{
                        backgroundColor: isLive
                          ? "rgba(68, 78, 44, 0.14)"
                          : "rgba(181, 58, 58, 0.12)",
                        color: isLive ? "var(--olive-text)" : "var(--red)",
                      }}
                    >
                      {camp.status === "ended"
                        ? "Ended"
                        : isLive
                        ? "Live"
                        : "Hidden"}
                    </span>
                  </div>

                  <p
                    className="font-serif text-base font-normal leading-snug"
                    style={{ color: "var(--text)" }}
                  >
                    {camp.name}
                  </p>

                  <div
                    className="flex items-center gap-3 text-[11px] font-mono tabular-nums pt-0.5"
                    style={{ color: "var(--text-dim)" }}
                  >
                    <span>
                      <strong style={{ color: "var(--text)" }}>
                        {camp.completions}
                      </strong>{" "}
                      done
                    </span>
                    <span>
                      <strong style={{ color: "var(--terra)" }}>
                        {camp.signups}
                      </strong>{" "}
                      signups
                    </span>
                    <span>
                      <strong style={{ color: "var(--gold)" }}>
                        {camp.shares}
                      </strong>{" "}
                      shares
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Migration Notice */}
      {payload?.tableMissing && (
        <div
          className="rounded-2xl p-4 border text-xs leading-relaxed"
          style={{
            borderColor: "rgba(166, 124, 30, 0.4)",
            backgroundColor: "rgba(166, 124, 30, 0.08)",
            color: "var(--text)",
          }}
        >
          <strong>Database table not created yet:</strong> Showing live
          in-memory events for this server instance. Run{" "}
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

      {/* ── Selected Campaign Deep-Dive ── */}
      {selected && totals && rates && (
        <>
          <div
            className="rounded-3xl p-5 sm:p-6 surface border shadow-xs flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4"
            style={{ borderColor: "var(--border-dim)" }}
          >
            <div className="space-y-1">
              <div className="flex items-center gap-2 flex-wrap">
                <span
                  className="text-[11px] font-semibold uppercase tracking-wider"
                  style={{ color: "var(--olive-text)" }}
                >
                  {selected.windowLabel} · {selected.campaignSlug}
                </span>
                <span
                  className="px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold uppercase tracking-wider"
                  style={{
                    backgroundColor: isSelectedBannerLive
                      ? "rgba(68, 78, 44, 0.14)"
                      : "rgba(181, 58, 58, 0.12)",
                    color: isSelectedBannerLive
                      ? "var(--olive-text)"
                      : "var(--red)",
                  }}
                >
                  {isSelectedBannerLive ? "Live in Parlor" : "Hidden in Parlor"}
                </span>
              </div>
              <h2
                className="font-serif text-xl sm:text-2xl font-normal"
                style={{ color: "var(--text)" }}
              >
                {selected.name}
              </h2>
              <p
                className="text-xs sm:text-sm"
                style={{ color: "var(--text-dim)" }}
              >
                {selected.subtitle}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              {selected.featureFlagKey && (
                <button
                  type="button"
                  disabled={updatingFeatureKey === selected.featureFlagKey}
                  onClick={() =>
                    onToggleFeature(
                      selected.featureFlagKey!,
                      !isSelectedBannerLive,
                      selected.name
                    )
                  }
                  className="px-3.5 py-2 rounded-xl text-xs font-semibold border cursor-pointer disabled:opacity-50"
                  style={{
                    borderColor: isSelectedBannerLive
                      ? "rgba(181, 58, 58, 0.35)"
                      : "var(--olive)",
                    color: isSelectedBannerLive ? "var(--red)" : "#FAF8F2",
                    backgroundColor: isSelectedBannerLive
                      ? "rgba(181, 58, 58, 0.06)"
                      : "var(--olive)",
                  }}
                >
                  {isSelectedBannerLive
                    ? "Hide from Parlor"
                    : "Publish to Parlor"}
                </button>
              )}

              <Link
                href={`${selected.route}/tree`}
                target="_blank"
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border"
                style={{
                  borderColor: "rgba(68, 78, 44, 0.35)",
                  color: "var(--olive-text)",
                  backgroundColor: "rgba(68, 78, 44, 0.06)",
                }}
              >
                <Sprout className="w-3.5 h-3.5" />
                View Canopy
              </Link>

              <Link
                href={selected.route}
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
            </div>
          </div>

          {/* 4 Headline KPI Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div
              className="rounded-2xl p-4 sm:p-5 surface border space-y-1.5"
              style={{ borderColor: "var(--border-dim)" }}
            >
              <div
                className="flex items-center justify-between text-xs"
                style={{ color: "var(--text-dim)" }}
              >
                <span>Completions</span>
                <TrendingUp
                  className="w-4 h-4"
                  style={{ color: "var(--olive)" }}
                />
              </div>
              <p
                className="font-serif text-3xl font-normal tabular-nums"
                style={{ color: "var(--text)" }}
              >
                {totals.completions.toLocaleString()}
              </p>
              <p className="text-xs" style={{ color: "var(--olive-text)" }}>
                {rates.completionRate}% of {totals.starts.toLocaleString()}{" "}
                starts
              </p>
            </div>

            <div
              className="rounded-2xl p-4 sm:p-5 surface border space-y-1.5"
              style={{ borderColor: "var(--border-dim)" }}
            >
              <div
                className="flex items-center justify-between text-xs"
                style={{ color: "var(--text-dim)" }}
              >
                <span>Fey Signups</span>
                <UserPlus
                  className="w-4 h-4"
                  style={{ color: "var(--terra)" }}
                />
              </div>
              <p
                className="font-serif text-3xl font-normal tabular-nums"
                style={{ color: "var(--text)" }}
              >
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
              <div
                className="flex items-center justify-between text-xs"
                style={{ color: "var(--text-dim)" }}
              >
                <span>Shares &amp; Cards</span>
                <Share2
                  className="w-4 h-4"
                  style={{ color: "var(--gold)" }}
                />
              </div>
              <p
                className="font-serif text-3xl font-normal tabular-nums"
                style={{ color: "var(--text)" }}
              >
                {(totals.shares + totals.cardExports).toLocaleString()}
              </p>
              <p className="text-xs" style={{ color: "var(--text-dim)" }}>
                {totals.shares} link shares ({rates.shareRate}%) ·{" "}
                {totals.cardExports} PNG cards
              </p>
            </div>

            <div
              className="rounded-2xl p-4 sm:p-5 surface border space-y-1.5"
              style={{ borderColor: "var(--border-dim)" }}
            >
              <div
                className="flex items-center justify-between text-xs"
                style={{ color: "var(--text-dim)" }}
              >
                <span>Challenge Visits</span>
                <Users
                  className="w-4 h-4"
                  style={{ color: "var(--olive)" }}
                />
              </div>
              <p
                className="font-serif text-3xl font-normal tabular-nums"
                style={{ color: "var(--text)" }}
              >
                {totals.challengeVisits.toLocaleString()}
              </p>
              <p className="text-xs" style={{ color: "var(--text-dim)" }}>
                {rates.challengeLiftRatio}x visits per share ·{" "}
                {totals.uniqueVisitors} unique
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
                <span
                  className="text-[11px] font-mono"
                  style={{ color: "var(--text-dim)" }}
                >
                  {totals.views} total views
                </span>
              </div>

              <div className="space-y-3">
                {funnelSteps.map((step) => (
                  <div key={step.label} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span
                        className="font-medium"
                        style={{ color: "var(--text)" }}
                      >
                        {step.label}
                      </span>
                      <span
                        className="font-mono tabular-nums"
                        style={{ color: "var(--text-dim)" }}
                      >
                        <strong style={{ color: "var(--text)" }}>
                          {step.value.toLocaleString()}
                        </strong>{" "}
                        · {step.sub}
                      </span>
                    </div>
                    <div
                      className="h-2 rounded-full overflow-hidden"
                      style={{ backgroundColor: "rgba(68, 78, 44, 0.12)" }}
                    >
                      <div
                        className="h-full rounded-full transition-all duration-500"
                        style={{
                          width: `${Math.max(
                            step.value > 0 ? 4 : 0,
                            Math.min(100, step.pctOfViews)
                          )}%`,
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

            {/* Dynamic Result Distribution */}
            <div
              className="rounded-3xl p-5 sm:p-6 surface border space-y-4"
              style={{ borderColor: "var(--border-dim)" }}
            >
              <div className="flex items-center justify-between gap-2">
                <h3
                  className="text-xs font-semibold uppercase tracking-wider"
                  style={{ color: "var(--olive-text)" }}
                >
                  Result Breakdown ({selected.resultBreakdown.length})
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
                    <Check
                      className="w-3 h-3"
                      style={{ color: "var(--olive)" }}
                    />
                  ) : (
                    <Copy className="w-3 h-3" />
                  )}
                  {copiedSummary ? "Copied Post" : "Copy Stats Post"}
                </button>
              </div>

              {selected.resultBreakdown.length === 0 ? (
                <p className="text-xs" style={{ color: "var(--text-dim)" }}>
                  No result outcomes recorded for this campaign yet.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {selected.resultBreakdown.map((item) => (
                    <div key={item.id} className="flex items-center gap-3">
                      <div
                        className="w-7 h-7 rounded-full shrink-0 flex items-center justify-center font-serif text-[11px] font-bold"
                        style={{
                          backgroundColor: item.accentColor,
                          color: "#FAF8F2",
                        }}
                      >
                        {item.initials}
                      </div>
                      <div className="flex-1 min-w-0 space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span
                            className="font-medium truncate"
                            style={{ color: "var(--text)" }}
                          >
                            {item.name}
                          </span>
                          <span
                            className="font-mono text-[11px] tabular-nums shrink-0"
                            style={{ color: "var(--text-dim)" }}
                          >
                            {item.count} ({item.pct}%)
                          </span>
                        </div>
                        <div
                          className="h-1.5 rounded-full overflow-hidden"
                          style={{ backgroundColor: "rgba(68, 78, 44, 0.1)" }}
                        >
                          <div
                            className="h-full rounded-full transition-all duration-500"
                            style={{
                              width: `${item.pct}%`,
                              backgroundColor: item.accentColor,
                            }}
                          />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Bottom Row: Traffic Sources, Share Channels, Daily Trend */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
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
              {selected.sources.length === 0 ? (
                <p className="text-xs" style={{ color: "var(--text-dim)" }}>
                  No visits recorded in this range yet.
                </p>
              ) : (
                <div className="space-y-2">
                  {selected.sources.map((item) => (
                    <div
                      key={item.source}
                      className="flex items-center justify-between text-xs"
                    >
                      <span style={{ color: "var(--text)" }}>
                        {SOURCE_LABELS[item.source] || item.source}
                      </span>
                      <span
                        className="font-mono font-semibold tabular-nums"
                        style={{ color: "var(--olive-text)" }}
                      >
                        {item.count}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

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
              {selected.shareChannels.length === 0 &&
              selected.cardFormats.length === 0 ? (
                <p className="text-xs" style={{ color: "var(--text-dim)" }}>
                  No shares or PNG exports recorded yet.
                </p>
              ) : (
                <div className="space-y-2">
                  {selected.shareChannels.map((item) => (
                    <div
                      key={`share-${item.channel}`}
                      className="flex items-center justify-between text-xs"
                    >
                      <span style={{ color: "var(--text)" }}>
                        {CHANNEL_LABELS[item.channel] || item.channel}
                      </span>
                      <span
                        className="font-mono font-semibold tabular-nums"
                        style={{ color: "var(--terra)" }}
                      >
                        {item.count}
                      </span>
                    </div>
                  ))}
                  {selected.cardFormats.map((item) => (
                    <div
                      key={`fmt-${item.format}`}
                      className="flex items-center justify-between text-xs"
                    >
                      <span style={{ color: "var(--text-dim)" }}>
                        {CHANNEL_LABELS[item.format] || item.format}
                      </span>
                      <span
                        className="font-mono font-semibold tabular-nums"
                        style={{ color: "var(--gold)" }}
                      >
                        {item.count}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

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
                <span
                  className="text-[10px] font-mono"
                  style={{ color: "var(--text-dim)" }}
                >
                  Completions
                </span>
              </div>
              <div className="h-28 flex items-end gap-1 pt-2">
                {selected.dailyTrend.map((day) => {
                  const h = Math.round((day.completions / maxDaily) * 100);
                  return (
                    <div
                      key={day.date}
                      className="flex-1 flex flex-col items-center justify-end h-full"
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
              <div
                className="flex items-center justify-between text-[10px] font-mono"
                style={{ color: "var(--text-dim)" }}
              >
                <span>{selected.dailyTrend[0]?.date.slice(5)}</span>
                <span>
                  {selected.dailyTrend[selected.dailyTrend.length - 1]?.date.slice(
                    5
                  )}
                </span>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
