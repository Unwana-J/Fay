import { NextRequest, NextResponse } from "next/server";
import { isAdminAuthorized } from "@/lib/admin-auth";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";
import {
  getInMemoryCampaignEvents,
  type StoredCampaignEvent,
} from "@/app/api/campaigns/track/route";
import {
  CAMPAIGNS_REGISTRY,
  getCampaignDefinition,
  type CampaignStatus,
} from "@/lib/campaigns-registry";
import type { FeatureFlags } from "@/lib/feature-flags";
import type { AdminRange } from "@/lib/admin-engagement";

export const dynamic = "force-dynamic";

export interface CampaignSummaryItem {
  slug: string;
  name: string;
  subtitle: string;
  route: string;
  status: CampaignStatus;
  windowLabel: string;
  featureFlagKey?: keyof FeatureFlags;
  shareUrl: string;
  views: number;
  starts: number;
  completions: number;
  signups: number;
  shares: number;
  cardExports: number;
  challengeVisits: number;
  completionRate: number;
  signupRate: number;
}

export interface CampaignDetailPayload {
  campaignSlug: string;
  name: string;
  subtitle: string;
  route: string;
  status: CampaignStatus;
  windowLabel: string;
  featureFlagKey?: keyof FeatureFlags;
  shareUrl: string;
  range: AdminRange;
  totals: {
    views: number;
    uniqueVisitors: number;
    starts: number;
    completions: number;
    shares: number;
    cardExports: number;
    signups: number;
    captureSkips: number;
    manifestoSprints: number;
    challengeVisits: number;
  };
  rates: {
    startRate: number;
    completionRate: number;
    shareRate: number;
    signupRate: number;
    sprintBridgeRate: number;
    challengeLiftRatio: number;
  };
  sources: Array<{ source: string; count: number }>;
  shareChannels: Array<{ channel: string; count: number }>;
  cardFormats: Array<{ format: string; count: number }>;
  resultBreakdown: Array<{
    id: string;
    name: string;
    shortName: string;
    initials: string;
    accentColor: string;
    count: number;
    pct: number;
  }>;
  dailyTrend: Array<{
    date: string;
    views: number;
    completions: number;
    shares: number;
    signups: number;
  }>;
}

export interface MultiCampaignAnalyticsResponse {
  range: AdminRange;
  storageMode: "supabase" | "memory_fallback";
  tableMissing: boolean;
  rollup: {
    totalCampaigns: number;
    views: number;
    completions: number;
    signups: number;
    shares: number;
    challengeVisits: number;
  };
  campaigns: CampaignSummaryItem[];
  selected: CampaignDetailPayload;
}

function getRangeCutoff(range: AdminRange): Date | null {
  if (range === "all") return null;
  const now = new Date();
  const days = range === "7d" ? 7 : 30;
  now.setDate(now.getDate() - days);
  return now;
}

function pct(num: number, den: number): number {
  if (den <= 0) return 0;
  return Math.round((num / den) * 100);
}

function formatFallbackSlugName(slug: string): string {
  return slug
    .replace(/[_-]+/g, " ")
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}

function buildDetailForSlug(
  slug: string,
  slugEvents: StoredCampaignEvent[],
  range: AdminRange
): CampaignDetailPayload {
  const def = getCampaignDefinition(slug);
  const name = def?.name ?? formatFallbackSlugName(slug);
  const subtitle = def?.subtitle ?? "Custom tracked campaign";
  const route = def?.route ?? "/games";
  const status: CampaignStatus = def?.status ?? "active";
  const windowLabel = def?.windowLabel ?? "Campaign";
  const shareUrl = def?.shareUrl ?? "https://fey.lokinlabs.com.ng/games";

  let views = 0;
  let starts = 0;
  let completions = 0;
  let shares = 0;
  let cardExports = 0;
  let signups = 0;
  let captureSkips = 0;
  let manifestoSprints = 0;
  let challengeVisits = 0;

  const uniqueVisitorSet = new Set<string>();
  const sourceCounts = new Map<string, number>();
  const shareChannelCounts = new Map<string, number>();
  const cardFormatCounts = new Map<string, number>();
  const resultCounts = new Map<string, number>();
  const dailyMap = new Map<
    string,
    { views: number; completions: number; shares: number; signups: number }
  >();

  for (let i = 13; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const key = d.toISOString().slice(0, 10);
    dailyMap.set(key, { views: 0, completions: 0, shares: 0, signups: 0 });
  }

  for (const ev of slugEvents) {
    const dayKey = (ev.created_at || "").slice(0, 10);
    const dayBucket = dailyMap.get(dayKey);

    if (ev.session_id) uniqueVisitorSet.add(ev.session_id);

    switch (ev.event_type) {
      case "view": {
        views++;
        if (dayBucket) dayBucket.views++;
        const src = ev.source || "direct";
        sourceCounts.set(src, (sourceCounts.get(src) || 0) + 1);
        if (src === "challenge_link") challengeVisits++;
        break;
      }
      case "start":
        starts++;
        break;
      case "complete":
        completions++;
        if (dayBucket) dayBucket.completions++;
        if (ev.matched_result) {
          resultCounts.set(
            ev.matched_result,
            (resultCounts.get(ev.matched_result) || 0) + 1
          );
        }
        break;
      case "share": {
        shares++;
        if (dayBucket) dayBucket.shares++;
        const ch = ev.channel || "other";
        shareChannelCounts.set(ch, (shareChannelCounts.get(ch) || 0) + 1);
        break;
      }
      case "card_export": {
        cardExports++;
        const fmt = ev.channel || "story";
        cardFormatCounts.set(fmt, (cardFormatCounts.get(fmt) || 0) + 1);
        break;
      }
      case "signup_convert":
        signups++;
        if (dayBucket) dayBucket.signups++;
        break;
      case "capture_skip":
        captureSkips++;
        break;
      case "manifesto_sprint":
        manifestoSprints++;
        break;
    }
  }

  const effectiveViews = Math.max(views, starts);

  // Merge registered result options with any dynamically discovered result IDs
  const seenResultIds = new Set<string>();
  const resultBreakdown: CampaignDetailPayload["resultBreakdown"] = [];

  if (def?.resultOptions) {
    for (const opt of def.resultOptions) {
      seenResultIds.add(opt.id);
      const count = resultCounts.get(opt.id) || 0;
      resultBreakdown.push({
        ...opt,
        count,
        pct: pct(count, completions),
      });
    }
  }

  for (const [resId, count] of resultCounts.entries()) {
    if (seenResultIds.has(resId)) continue;
    const pretty = formatFallbackSlugName(resId);
    resultBreakdown.push({
      id: resId,
      name: pretty,
      shortName: pretty,
      initials: pretty.slice(0, 2).toUpperCase(),
      accentColor: "#444E2C",
      count,
      pct: pct(count, completions),
    });
  }

  resultBreakdown.sort((a, b) => b.count - a.count);

  return {
    campaignSlug: slug,
    name,
    subtitle,
    route,
    status,
    windowLabel,
    featureFlagKey: def?.featureFlagKey,
    shareUrl,
    range,
    totals: {
      views: effectiveViews,
      uniqueVisitors: uniqueVisitorSet.size,
      starts,
      completions,
      shares,
      cardExports,
      signups,
      captureSkips,
      manifestoSprints,
      challengeVisits,
    },
    rates: {
      startRate: pct(starts, effectiveViews),
      completionRate: pct(completions, starts),
      shareRate: pct(shares, completions),
      signupRate: pct(signups, completions),
      sprintBridgeRate: pct(manifestoSprints, completions),
      challengeLiftRatio:
        shares > 0 ? Number((challengeVisits / shares).toFixed(2)) : 0,
    },
    sources: Array.from(sourceCounts.entries())
      .map(([source, count]) => ({ source, count }))
      .sort((a, b) => b.count - a.count),
    shareChannels: Array.from(shareChannelCounts.entries())
      .map(([channel, count]) => ({ channel, count }))
      .sort((a, b) => b.count - a.count),
    cardFormats: Array.from(cardFormatCounts.entries())
      .map(([format, count]) => ({ format, count }))
      .sort((a, b) => b.count - a.count),
    resultBreakdown,
    dailyTrend: Array.from(dailyMap.entries()).map(([date, vals]) => ({
      date,
      ...vals,
    })),
  };
}

export async function GET(req: NextRequest) {
  if (!isAdminAuthorized(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const requestedSlug = req.nextUrl.searchParams.get("campaign")?.trim() || "";
  const rangeParam = req.nextUrl.searchParams.get("range");
  const range: AdminRange =
    rangeParam === "7d" || rangeParam === "30d" ? rangeParam : "all";
  const cutoff = getRangeCutoff(range);

  let allEvents: StoredCampaignEvent[] = [];
  let storageMode: "supabase" | "memory_fallback" = "memory_fallback";
  let tableMissing = false;

  if (isSupabaseConfigured && supabase) {
    let query = supabase
      .from("campaign_events")
      .select(
        "campaign_slug, event_type, session_id, matched_result, channel, source, metadata, created_at"
      )
      .order("created_at", { ascending: false })
      .limit(20000);

    if (cutoff) {
      query = query.gte("created_at", cutoff.toISOString());
    }

    const { data, error } = await query;
    if (!error && Array.isArray(data)) {
      allEvents = data as StoredCampaignEvent[];
      storageMode = "supabase";
    } else {
      tableMissing = Boolean(
        error && /relation .* does not exist|42P01|schema cache/i.test(error.message)
      );
      allEvents = getInMemoryCampaignEvents().filter((e) => {
        if (cutoff && new Date(e.created_at) < cutoff) return false;
        return true;
      });
    }
  } else {
    allEvents = getInMemoryCampaignEvents().filter((e) => {
      if (cutoff && new Date(e.created_at) < cutoff) return false;
      return true;
    });
  }

  // Group events by campaign_slug
  const eventsBySlug = new Map<string, StoredCampaignEvent[]>();
  for (const reg of CAMPAIGNS_REGISTRY) {
    eventsBySlug.set(reg.slug, []);
  }
  for (const ev of allEvents) {
    const list = eventsBySlug.get(ev.campaign_slug) ?? [];
    list.push(ev);
    eventsBySlug.set(ev.campaign_slug, list);
  }

  const allSlugs = Array.from(eventsBySlug.keys());
  const detailsBySlug = new Map<string, CampaignDetailPayload>();
  for (const slug of allSlugs) {
    detailsBySlug.set(
      slug,
      buildDetailForSlug(slug, eventsBySlug.get(slug) ?? [], range)
    );
  }

  const selectedSlug =
    requestedSlug && detailsBySlug.has(requestedSlug)
      ? requestedSlug
      : CAMPAIGNS_REGISTRY[0]?.slug || allSlugs[0] || "politician_2027";

  const selected =
    detailsBySlug.get(selectedSlug) ??
    buildDetailForSlug(selectedSlug, [], range);

  const campaigns: CampaignSummaryItem[] = allSlugs.map((slug) => {
    const d = detailsBySlug.get(slug)!;
    return {
      slug: d.campaignSlug,
      name: d.name,
      subtitle: d.subtitle,
      route: d.route,
      status: d.status,
      windowLabel: d.windowLabel,
      featureFlagKey: d.featureFlagKey,
      shareUrl: d.shareUrl,
      views: d.totals.views,
      starts: d.totals.starts,
      completions: d.totals.completions,
      signups: d.totals.signups,
      shares: d.totals.shares,
      cardExports: d.totals.cardExports,
      challengeVisits: d.totals.challengeVisits,
      completionRate: d.rates.completionRate,
      signupRate: d.rates.signupRate,
    };
  });

  const rollup = campaigns.reduce(
    (acc, c) => {
      acc.views += c.views;
      acc.completions += c.completions;
      acc.signups += c.signups;
      acc.shares += c.shares;
      acc.challengeVisits += c.challengeVisits;
      return acc;
    },
    {
      totalCampaigns: campaigns.length,
      views: 0,
      completions: 0,
      signups: 0,
      shares: 0,
      challengeVisits: 0,
    }
  );

  const payload: MultiCampaignAnalyticsResponse = {
    range,
    storageMode,
    tableMissing,
    rollup,
    campaigns,
    selected,
  };

  return NextResponse.json({ success: true, data: payload });
}
