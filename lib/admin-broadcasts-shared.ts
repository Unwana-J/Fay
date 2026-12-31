export const DEFAULT_FALLBACK_NAME = "friend";
export const FALLBACK_NAME_SUGGESTIONS = ["friend", "there", "scholar"] as const;

export const MAX_TITLE_LENGTH = 110;
export const MAX_PUSH_BODY_LENGTH = 240;
export const MAX_EMAIL_BODY_LENGTH = 2500;

const GENERIC_USERNAMES = new Set(["scholar", "guest", "anonymous", "user"]);
const USERNAME_TOKEN_RE = /@username\b/gi;

export type BroadcastAudience = "registered" | "all";
export type BroadcastChannel = "push" | "email" | "both";
export type ScheduledBroadcastStatus = "scheduled" | "sending" | "sent" | "cancelled" | "failed";

export function getMaxBodyLength(channel: BroadcastChannel): number {
  return channel === "email" ? MAX_EMAIL_BODY_LENGTH : MAX_PUSH_BODY_LENGTH;
}

export type EditorialEmailBlock =
  | { type: "heading"; text: string }
  | { type: "quote"; text: string }
  | { type: "list"; items: Array<{ lead?: string; text: string }> }
  | { type: "divider" }
  | { type: "paragraph"; text: string };

export function parseInlineBold(text: string): Array<{ text: string; bold: boolean }> {
  const segments: Array<{ text: string; bold: boolean }> = [];
  const regex = /\*\*([^*]+)\*\*/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      segments.push({ text: text.slice(lastIndex, match.index), bold: false });
    }
    segments.push({ text: match[1], bold: true });
    lastIndex = regex.lastIndex;
  }

  if (lastIndex < text.length) {
    segments.push({ text: text.slice(lastIndex), bold: false });
  }

  return segments.length > 0 ? segments : [{ text, bold: false }];
}

export function stripInlineMarkdown(text: string): string {
  return text.replace(/\*\*([^*]+)\*\*/g, "$1");
}

function parseListItem(raw: string): { lead?: string; text: string } {
  const boldLeadMatch = raw.match(/^\*\*([^*]+)\*\*\s*(?:[—–-]|[:])\s*(.+)$/);
  if (boldLeadMatch) {
    return { lead: boldLeadMatch[1].trim(), text: boldLeadMatch[2].trim() };
  }
  return { text: raw.trim() };
}

export function parseEditorialEmailBlocks(body: string): EditorialEmailBlock[] {
  const lines = body.replace(/\r\n/g, "\n").split("\n");
  const blocks: EditorialEmailBlock[] = [];
  let i = 0;

  while (i < lines.length) {
    const trimmed = lines[i].trim();
    if (!trimmed) {
      i += 1;
      continue;
    }

    if (trimmed === "---") {
      blocks.push({ type: "divider" });
      i += 1;
      continue;
    }

    if (trimmed.startsWith("## ")) {
      blocks.push({ type: "heading", text: trimmed.slice(3).trim() });
      i += 1;
      continue;
    }

    if (trimmed.startsWith("> ")) {
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith("> ")) {
        quoteLines.push(lines[i].trim().slice(2).trim());
        i += 1;
      }
      blocks.push({ type: "quote", text: quoteLines.join(" ") });
      continue;
    }

    if (/^[-•*]\s+/.test(trimmed)) {
      const items: Array<{ lead?: string; text: string }> = [];
      while (i < lines.length && /^[-•*]\s+/.test(lines[i].trim())) {
        const rawItem = lines[i].trim().replace(/^[-•*]\s+/, "");
        items.push(parseListItem(rawItem));
        i += 1;
      }
      blocks.push({ type: "list", items });
      continue;
    }

    const paraLines: string[] = [];
    while (i < lines.length) {
      const cur = lines[i].trim();
      if (
        !cur ||
        cur === "---" ||
        cur.startsWith("## ") ||
        cur.startsWith("> ") ||
        /^[-•*]\s+/.test(cur)
      ) {
        break;
      }
      paraLines.push(cur);
      i += 1;
    }
    if (paraLines.length > 0) {
      blocks.push({ type: "paragraph", text: paraLines.join(" ") });
    }
  }

  return blocks;
}

export function getEmailCtaLabel(path: string): string {
  const clean = (path.trim().split("?")[0] || "/").replace(/\/+$/, "") || "/";
  if (clean === "/games") return "Explore The Parlor";
  if (clean.startsWith("/games/trivia")) return "Play Naija Trivia";
  if (clean.startsWith("/games/mathletics")) return "Try Quant Today";
  if (clean.startsWith("/games/custom-trivia")) return "Create a Trivia Night";
  if (clean.startsWith("/podium")) return "Step Up to The Podium";
  if (clean.startsWith("/play")) return "Play Online Articulate";
  if (clean.startsWith("/classroom")) return "Open Classrooms";
  if (clean.startsWith("/discover")) return "Discover a Topic";
  if (clean.startsWith("/library")) return "Visit Your Library";
  if (clean.startsWith("/about")) return "See What's Inside Fey";
  return "Step Into Fey";
}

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
