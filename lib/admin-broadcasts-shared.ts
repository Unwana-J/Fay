export const DEFAULT_FALLBACK_NAME = "friend";
export const FALLBACK_NAME_SUGGESTIONS = ["friend", "there", "scholar"] as const;

const GENERIC_USERNAMES = new Set(["scholar", "guest", "anonymous", "user"]);
const USERNAME_TOKEN_RE = /@username\b/gi;

export type BroadcastAudience = "registered" | "all";
export type BroadcastChannel = "push" | "email" | "both";
export type ScheduledBroadcastStatus = "scheduled" | "sending" | "sent" | "cancelled" | "failed";

export interface BroadcastDeliverySummary {
  audience: BroadcastAudience;
  channel: BroadcastChannel;
  targeted: number;
  uniqueUsers: number;
  quietSkipped: number;
  sent: number;
  expired: number;
  failed: number;
  emailTargeted?: number;
  emailSent?: number;
  emailFailed?: number;
}

export interface ScheduledBroadcastItem {
  id: string;
  title: string;
  body: string;
  url: string;
  audience: BroadcastAudience;
  channel: BroadcastChannel;
  includePaused: boolean;
  respectQuietHours: boolean;
  fallbackName: string;
  scheduledFor: string;
  status: ScheduledBroadcastStatus;
  sentAt: string | null;
  resultSummary: BroadcastDeliverySummary | null;
  errorMessage: string | null;
  createdAt: string;
}

export interface BroadcastInput {
  title: string;
  body: string;
  url: string;
  audience: BroadcastAudience;
  channel?: BroadcastChannel;
  includePaused: boolean;
  respectQuietHours: boolean;
  fallbackName?: string;
}

export function hasUsernameToken(text: string): boolean {
  return /@username\b/i.test(text);
}

export function sanitizeFallbackName(raw?: string | null): string {
  const cleaned = (raw ?? "").trim().replace(/^@+/, "").slice(0, 30);
  return cleaned || DEFAULT_FALLBACK_NAME;
}

export function resolveRecipientDisplayName(
  rawUsername: string | null | undefined,
  fallbackName = DEFAULT_FALLBACK_NAME
): string {
  const cleaned = (rawUsername ?? "").trim().replace(/^@+/, "");
  if (!cleaned || GENERIC_USERNAMES.has(cleaned.toLowerCase())) {
    return sanitizeFallbackName(fallbackName);
  }
  return cleaned;
}

export function personalizeBroadcastText(
  template: string,
  rawUsername: string | null | undefined,
  fallbackName = DEFAULT_FALLBACK_NAME
): string {
  if (!hasUsernameToken(template)) return template;
  const displayName = resolveRecipientDisplayName(rawUsername, fallbackName);
  return template.replace(USERNAME_TOKEN_RE, displayName);
}
