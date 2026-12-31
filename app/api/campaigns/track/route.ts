import { NextRequest, NextResponse } from "next/server";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";
import type { CampaignEventType } from "@/lib/campaign-tracker";

const ALLOWED_EVENTS = new Set<CampaignEventType>([
  "view",
  "start",
  "complete",
  "share",
  "card_export",
  "signup_convert",
  "capture_skip",
  "manifesto_sprint",
]);

export interface StoredCampaignEvent {
  campaign_slug: string;
  event_type: CampaignEventType;
  session_id: string | null;
  matched_result: string | null;
  channel: string | null;
  source: string | null;
  metadata: Record<string, unknown>;
  created_at: string;
}

// In-memory runtime fallback so local dev and pre-migration environments still show live metrics
const globalForCampaigns = globalThis as unknown as {
  __feyCampaignEvents?: StoredCampaignEvent[];
};

export function getInMemoryCampaignEvents(): StoredCampaignEvent[] {
  if (!globalForCampaigns.__feyCampaignEvents) {
    globalForCampaigns.__feyCampaignEvents = [];
  }
  return globalForCampaigns.__feyCampaignEvents;
}

function cleanStr(val: unknown, maxLen: number): string | null {
  if (typeof val !== "string") return null;
  const trimmed = val.trim();
  return trimmed ? trimmed.slice(0, maxLen) : null;
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const campaignSlug = cleanStr(body?.campaignSlug, 64);
    const eventType = cleanStr(body?.eventType, 32) as CampaignEventType | null;

    if (!campaignSlug || !eventType || !ALLOWED_EVENTS.has(eventType)) {
      return NextResponse.json(
        { success: false, error: "Invalid campaign event payload." },
        { status: 400 }
      );
    }

    const record: StoredCampaignEvent = {
      campaign_slug: campaignSlug,
      event_type: eventType,
      session_id: cleanStr(body?.sessionId, 80),
      matched_result: cleanStr(body?.matchedResult, 64),
      channel: cleanStr(body?.channel, 48),
      source: cleanStr(body?.source, 64),
      metadata:
        body?.metadata && typeof body.metadata === "object"
          ? body.metadata
          : {},
      created_at: new Date().toISOString(),
    };

    const mem = getInMemoryCampaignEvents();
    mem.push(record);
    if (mem.length > 5000) {
      mem.splice(0, mem.length - 5000);
    }

    if (isSupabaseConfigured && supabase) {
      const { error } = await supabase.from("campaign_events").insert({
        campaign_slug: record.campaign_slug,
        event_type: record.event_type,
        session_id: record.session_id,
        matched_result: record.matched_result,
        channel: record.channel,
        source: record.source,
        metadata: record.metadata,
      });

      if (error) {
        // Silently degrade to in-memory buffer if migration hasn't been applied yet
        return NextResponse.json({
          success: true,
          persisted: false,
        });
      }
      return NextResponse.json({ success: true, persisted: true });
    }

    return NextResponse.json({ success: true, persisted: false });
  } catch {
    return NextResponse.json(
      { success: false, error: "Failed to record campaign event." },
      { status: 500 }
    );
  }
}
