export type CampaignEventType =
  | "view"
  | "start"
  | "complete"
  | "share"
  | "card_export"
  | "signup_convert"
  | "capture_skip"
  | "manifesto_sprint";

export interface CampaignTrackInput {
  campaignSlug: string;
  eventType: CampaignEventType;
  matchedResult?: string;
  channel?: string;
  source?: string;
  metadata?: Record<string, string | number | boolean>;
}

const SESSION_KEY = "fey_campaign_session_id";

export function getOrCreateCampaignSessionId(): string {
  if (typeof window === "undefined") return "ssr";
  try {
    const existing = window.localStorage.getItem(SESSION_KEY);
    if (existing) return existing;
    const next =
      typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
        ? crypto.randomUUID()
        : `sess_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
    window.localStorage.setItem(SESSION_KEY, next);
    return next;
  } catch {
    return `sess_${Date.now()}`;
  }
}

/**
 * Lightweight, non-blocking campaign telemetry ping to `/api/campaigns/track`.
 */
export function trackCampaignEvent(input: CampaignTrackInput): void {
  if (typeof window === "undefined") return;
  const sessionId = getOrCreateCampaignSessionId();
  const payload = JSON.stringify({
    ...input,
    sessionId,
  });

  try {
    fetch("/api/campaigns/track", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: payload,
      keepalive: true,
    }).catch(() => {});
  } catch {
    // Never block UX on telemetry
  }
}
