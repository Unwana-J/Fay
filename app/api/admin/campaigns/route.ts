import { NextRequest, NextResponse } from "next/server";
import { isAdminAuthorized } from "@/lib/admin-auth";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";
import {
  getInMemoryCampaignEvents,
  type StoredCampaignEvent,
} from "@/app/api/campaigns/track/route";
import { POLITICIANS } from "@/lib/politician-quiz";
import type { AdminRange } from "@/lib/admin-engagement";

export const dynamic = "force-dynamic";

export interface CampaignAnalyticsPayload {
  campaignSlug: string;
  range: AdminRange;
  storageMode: "supabase" | "memory_fallback";
  tableMissing: boolean;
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
  politicianBreakdown: Array<{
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

export async function GET(req: NextRequest) {
  if (!isAdminAuthorized(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const campaignSlug =
    req.nextUrl.searchParams.get("campaign")?.trim() || "politician_2027";
  const rangeParam = req.nextUrl.searchParams.get("range");
  const range: AdminRange =
    rangeParam === "7d" || rangeParam === "30d" ? rangeParam : "all";
  const cutoff = getRangeCutoff(range);

  let events: StoredCampaignEvent[] = [];
  let storageMode: "supabase" | "memory_fallback" = "memory_fallback";
  let tableMissing = false;

  if (isSupabaseConfigured && supabase) {
    let query = supabase
      .from("campaign_events")
      .select(
        "campaign_slug, event_type, session_id, matched_result, channel, source, metadata, created_at"
      )
      .eq("campaign_slug", campaignSlug)
      .order("created_at", { ascending: false })
      .limit(10000);

    if (cutoff) {
      query = query.gte("created_at", cutoff.toISOString());
    }

    const { data, error } = await query;
    if (!error && Array.isArray(data)) {
      events = data as StoredCampaignEvent[];
      storageMode = "supabase";
    } else {
      tableMissing = Boolean(
        error && /relation .* does not exist|42P01|schema cache/i.test(error.message)
      );
      events = getInMemoryCampaignEvents().filter((e) => {
        if (e.campaign_slug !== campaignSlug) return false;
        if (cutoff && new Date(e.created_at) < cutoff) return false;
        return true;
      });
    }
  } else {
    events = getInMemoryCampaignEvents().filter((e) => {
      if (e.campaign_slug !== campaignSlug) return false;
      if (cutoff && new Date(e.created_at) < cutoff) return false;
      return true;
    });
  }

  // Aggregate metrics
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
  const polCounts = new Map<string, number>();
  const dailyMap = new Map<
    string,
    { views: number; completions: number; shares: number; signups: number }
  >();

  // Pre-seed last 14 days so the trend chart is always smooth
  for (let i = 13; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const key = d.toISOString().slice(0, 10);
    dailyMap.set(key, { views: 0, completions: 0, shares: 0, signups: 0 });
  }

  for (const ev of events) {
    const dayKey = (ev.created_at || "").slice(0, 10);
    const dayBucket = dailyMap.get(dayKey);

    if (ev.session_id) {
      uniqueVisitorSet.add(ev.session_id);
    }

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
          polCounts.set(
            ev.matched_result,
            (polCounts.get(ev.matched_result) || 0) + 1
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
  const politicianBreakdown = POLITICIANS.map((p) => {
    const count = polCounts.get(p.id) || 0;
    return {
      id: p.id,
      name: p.name,
      shortName: p.shortName,
      initials: p.initials,
      accentColor: p.accentColor,
      count,
      pct: pct(count, completions),
    };
  }).sort((a, b) => b.count - a.count);

  const payload: CampaignAnalyticsPayload = {
    campaignSlug,
    range,
    storageMode,
    tableMissing,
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
    politicianBreakdown,
    dailyTrend: Array.from(dailyMap.entries()).map(([date, vals]) => ({
      date,
      ...vals,
    })),
  };

  return NextResponse.json({ success: true, campaign: payload });
}
