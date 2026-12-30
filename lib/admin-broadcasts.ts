import { supabase } from "@/lib/supabase";
import {
  localParts,
  QUIET_END_MIN,
  QUIET_START_MIN,
  type PushSubscriptionRow,
} from "@/lib/reminder-rules";
import {
  ensureWebPushConfigured,
  sendPushToRow,
  type PushPayload,
  type PushTargetRow,
} from "@/lib/push-sender";

import {
  DEFAULT_FALLBACK_NAME,
  FALLBACK_NAME_SUGGESTIONS,
  hasUsernameToken,
  personalizeBroadcastText,
  resolveRecipientDisplayName,
  sanitizeFallbackName,
  type BroadcastAudience,
  type BroadcastDeliverySummary,
  type BroadcastInput,
  type ScheduledBroadcastItem,
  type ScheduledBroadcastStatus,
} from "@/lib/admin-broadcasts-shared";

export {
  DEFAULT_FALLBACK_NAME,
  FALLBACK_NAME_SUGGESTIONS,
  hasUsernameToken,
  personalizeBroadcastText,
  resolveRecipientDisplayName,
  sanitizeFallbackName,
  type BroadcastAudience,
  type BroadcastDeliverySummary,
  type BroadcastInput,
  type ScheduledBroadcastItem,
  type ScheduledBroadcastStatus,
};

const SUB_TABLE = "push_subscriptions";
const SCHEDULE_TABLE = "scheduled_push_broadcasts";
const PAGE_SIZE = 1000;
const SEND_CONCURRENCY = 25;

type RawSubRow = PushSubscriptionRow & {
  enabled?: boolean | null;
  created_at?: string | null;
};

type DbScheduledRow = {
  id: string;
  title: string;
  body: string;
  url: string;
  audience: string;
  include_paused: boolean;
  respect_quiet_hours: boolean;
  fallback_name: string;
  scheduled_for: string;
  status: string;
  sent_at: string | null;
  result_summary: BroadcastDeliverySummary | null;
  error_message: string | null;
  created_at: string;
};

// Local in-memory fallback when Supabase is not configured (e.g. local dev without keys)
const memoryScheduledBroadcasts: ScheduledBroadcastItem[] = [];

function mapDbRow(row: DbScheduledRow): ScheduledBroadcastItem {
  return {
    id: row.id,
    title: row.title,
    body: row.body,
    url: row.url || "/",
    audience: row.audience === "all" ? "all" : "registered",
    includePaused: Boolean(row.include_paused),
    respectQuietHours: row.respect_quiet_hours !== false,
    fallbackName: sanitizeFallbackName(row.fallback_name),
    scheduledFor: row.scheduled_for,
    status: (row.status as ScheduledBroadcastStatus) || "scheduled",
    sentAt: row.sent_at,
    resultSummary: row.result_summary,
    errorMessage: row.error_message,
    createdAt: row.created_at,
  };
}

function isMissingTableError(message?: string): boolean {
  if (!message) return false;
  return (
    message.includes(SCHEDULE_TABLE) &&
    (message.includes("does not exist") || message.includes("schema cache"))
  );
}

export async function fetchAllSubscriptions(): Promise<RawSubRow[]> {
  if (!supabase) return [];
  const rows: RawSubRow[] = [];
  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error } = await supabase
      .from(SUB_TABLE)
      .select("*")
      .order("created_at", { ascending: true })
      .range(from, from + PAGE_SIZE - 1);
    if (error) throw new Error(error.message);
    rows.push(...((data ?? []) as RawSubRow[]));
    if (!data || data.length < PAGE_SIZE) break;
  }
  return rows;
}

export async function fetchRegisteredAndUsernames(): Promise<{
  registeredIds: Set<string>;
  usernamesById: Map<string, string>;
}> {
  const registeredIds = new Set<string>();
  const usernamesById = new Map<string, string>();
  if (!supabase) return { registeredIds, usernamesById };

  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error } = await supabase
      .from("user_profiles")
      .select("id, username, email, is_banned, is_deactivated")
      .range(from, from + PAGE_SIZE - 1);
    if (error || !data) break;

    for (const row of data as Array<{
      id?: string | null;
      username?: string | null;
      email?: string | null;
      is_banned?: boolean | null;
      is_deactivated?: boolean | null;
    }>) {
      const id = (row.id ?? "").trim();
      if (!id) continue;
      if (row.username && row.username.trim()) {
        usernamesById.set(id, row.username.trim());
      }
      if (row.email && row.email.trim().length > 0 && !row.is_banned && !row.is_deactivated) {
        registeredIds.add(id);
      }
    }
    if (data.length < PAGE_SIZE) break;
  }

  return { registeredIds, usernamesById };
}

export async function lookupUsernameByUserId(userId: string | null | undefined): Promise<string | null> {
  const uid = (userId ?? "").trim();
  if (!uid || !supabase) return null;
  const { data } = await supabase
    .from("user_profiles")
    .select("username")
    .eq("id", uid)
    .maybeSingle();
  return (data as { username?: string | null } | null)?.username ?? null;
}

export async function executeBroadcast(
  input: BroadcastInput,
  options: { dryRun: boolean; now?: Date; tagSuffix?: string }
): Promise<BroadcastDeliverySummary> {
  const now = options.now ?? new Date();
  const fallbackName = sanitizeFallbackName(input.fallbackName);
  const needsPersonalization = hasUsernameToken(input.title) || hasUsernameToken(input.body);

  const [subs, { registeredIds, usernamesById }] = await Promise.all([
    fetchAllSubscriptions(),
    fetchRegisteredAndUsernames(),
  ]);

  const audienceMatched = subs.filter((row) => {
    if (row.enabled === false) return false;
    if (!input.includePaused && row.paused_at) return false;
    if (input.audience === "registered") {
      const uid = (row.user_id || "").trim();
      return Boolean(uid && registeredIds.has(uid));
    }
    return true;
  });

  const eligible = audienceMatched.filter((row) => {
    if (!input.respectQuietHours) return true;
    const local = localParts(now, row.timezone || "Africa/Lagos");
    return local.minutes >= QUIET_END_MIN && local.minutes < QUIET_START_MIN;
  });

  const quietSkipped = audienceMatched.length - eligible.length;
  const uniqueUsers = new Set(eligible.map((r) => (r.user_id || "").trim() || r.id)).size;

  if (options.dryRun) {
    return {
      audience: input.audience,
      targeted: eligible.length,
      uniqueUsers,
      quietSkipped,
      sent: 0,
      expired: 0,
      failed: 0,
    };
  }

  if (!ensureWebPushConfigured()) {
    throw new Error("VAPID keys are not configured.");
  }

  const todayKey = now.toISOString().slice(0, 10);
  const tag = options.tagSuffix ? `fey-broadcast-${options.tagSuffix}` : `fey-broadcast-${todayKey}`;

  const sharedPayload: PushPayload = {
    title: input.title,
    body: input.body,
    url: input.url.startsWith("/") ? input.url : "/",
    tag,
    template: "admin_broadcast",
    renotify: true,
  };

  const tally = { sent: 0, expired: 0, failed: 0 };
  for (let i = 0; i < eligible.length; i += SEND_CONCURRENCY) {
    const batch = eligible.slice(i, i + SEND_CONCURRENCY);
    const results = await Promise.all(
      batch.map((row) => {
        const uid = (row.user_id || "").trim();
        const payload: PushPayload = needsPersonalization
          ? {
              ...sharedPayload,
              title: personalizeBroadcastText(input.title, usernamesById.get(uid), fallbackName),
              body: personalizeBroadcastText(input.body, usernamesById.get(uid), fallbackName),
            }
          : sharedPayload;
        return sendPushToRow(row as PushTargetRow, payload, {
          ttlSeconds: 24 * 3600,
          urgency: "normal",
        });
      })
    );
    for (const outcome of results) tally[outcome] += 1;
  }

  return {
    audience: input.audience,
    targeted: eligible.length,
    uniqueUsers,
    quietSkipped,
    ...tally,
  };
}

export async function listScheduledBroadcasts(): Promise<ScheduledBroadcastItem[]> {
  if (!supabase) {
    return [...memoryScheduledBroadcasts].sort(
      (a, b) => new Date(a.scheduledFor).getTime() - new Date(b.scheduledFor).getTime()
    );
  }

  const { data, error } = await supabase
    .from(SCHEDULE_TABLE)
    .select("*")
    .order("scheduled_for", { ascending: true })
    .limit(50);

  if (error) {
    if (isMissingTableError(error.message)) {
      return [...memoryScheduledBroadcasts];
    }
    throw new Error(error.message);
  }

  return ((data ?? []) as DbScheduledRow[]).map(mapDbRow);
}

export async function createScheduledBroadcast(
  input: BroadcastInput & { scheduledFor: string }
): Promise<ScheduledBroadcastItem> {
  const fallbackName = sanitizeFallbackName(input.fallbackName);
  const url = input.url.startsWith("/") ? input.url : "/";

  if (!supabase) {
    const item: ScheduledBroadcastItem = {
      id: `local-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      title: input.title,
      body: input.body,
      url,
      audience: input.audience,
      includePaused: input.includePaused,
      respectQuietHours: input.respectQuietHours,
      fallbackName,
      scheduledFor: input.scheduledFor,
      status: "scheduled",
      sentAt: null,
      resultSummary: null,
      errorMessage: null,
      createdAt: new Date().toISOString(),
    };
    memoryScheduledBroadcasts.push(item);
    return item;
  }

  const { data, error } = await supabase
    .from(SCHEDULE_TABLE)
    .insert({
      title: input.title,
      body: input.body,
      url,
      audience: input.audience,
      include_paused: input.includePaused,
      respect_quiet_hours: input.respectQuietHours,
      fallback_name: fallbackName,
      scheduled_for: input.scheduledFor,
      status: "scheduled",
    })
    .select("*")
    .single();

  if (error) {
    if (isMissingTableError(error.message)) {
      throw new Error(
        "Scheduled broadcasts table is not yet created in Supabase. Run migration 20261230_scheduled_push_broadcasts.sql first."
      );
    }
    throw new Error(error.message);
  }

  return mapDbRow(data as DbScheduledRow);
}

export async function cancelScheduledBroadcast(id: string): Promise<boolean> {
  if (!supabase) {
    const idx = memoryScheduledBroadcasts.findIndex((i) => i.id === id && i.status === "scheduled");
    if (idx === -1) return false;
    memoryScheduledBroadcasts[idx] = { ...memoryScheduledBroadcasts[idx], status: "cancelled" };
    return true;
  }

  const { data, error } = await supabase
    .from(SCHEDULE_TABLE)
    .update({ status: "cancelled", updated_at: new Date().toISOString() })
    .eq("id", id)
    .eq("status", "scheduled")
    .select("id");

  if (error) throw new Error(error.message);
  return (data?.length ?? 0) > 0;
}

export async function sendScheduledBroadcastNow(id: string): Promise<BroadcastDeliverySummary> {
  if (!supabase) {
    throw new Error("Supabase is not connected in this environment — live push delivery requires Supabase.");
  }

  // Atomically claim so cron cannot double-send
  const { data: claimed, error: claimErr } = await supabase
    .from(SCHEDULE_TABLE)
    .update({ status: "sending", updated_at: new Date().toISOString() })
    .eq("id", id)
    .eq("status", "scheduled")
    .select("*")
    .maybeSingle();

  if (claimErr) throw new Error(claimErr.message);
  if (!claimed) {
    throw new Error("Scheduled broadcast was not found or has already been sent/cancelled.");
  }

  const item = mapDbRow(claimed as DbScheduledRow);
  try {
    const summary = await executeBroadcast(
      {
        title: item.title,
        body: item.body,
        url: item.url,
        audience: item.audience,
        includePaused: item.includePaused,
        respectQuietHours: item.respectQuietHours,
        fallbackName: item.fallbackName,
      },
      { dryRun: false, tagSuffix: item.id.slice(0, 8) }
    );

    await supabase
      .from(SCHEDULE_TABLE)
      .update({
        status: "sent",
        sent_at: new Date().toISOString(),
        result_summary: summary,
        error_message: null,
        updated_at: new Date().toISOString(),
      })
      .eq("id", item.id);

    return summary;
  } catch (err) {
    await supabase
      .from(SCHEDULE_TABLE)
      .update({
        status: "failed",
        error_message: (err as Error).message,
        updated_at: new Date().toISOString(),
      })
      .eq("id", item.id);
    throw err;
  }
}

export async function dispatchScheduledBroadcasts(
  now: Date,
  dryRun: boolean
): Promise<{ due: number; sentBroadcasts: number; deliveredDevices: number; failedBroadcasts: number }> {
  if (!supabase) {
    return { due: 0, sentBroadcasts: 0, deliveredDevices: 0, failedBroadcasts: 0 };
  }

  const { data, error } = await supabase
    .from(SCHEDULE_TABLE)
    .select("*")
    .eq("status", "scheduled")
    .lte("scheduled_for", now.toISOString())
    .order("scheduled_for", { ascending: true })
    .limit(10);

  if (error) {
    if (isMissingTableError(error.message)) {
      return { due: 0, sentBroadcasts: 0, deliveredDevices: 0, failedBroadcasts: 0 };
    }
    throw new Error(error.message);
  }

  const dueRows = (data ?? []) as DbScheduledRow[];
  if (dryRun || dueRows.length === 0) {
    return { due: dueRows.length, sentBroadcasts: 0, deliveredDevices: 0, failedBroadcasts: 0 };
  }

  let sentBroadcasts = 0;
  let deliveredDevices = 0;
  let failedBroadcasts = 0;

  for (const row of dueRows) {
    // Atomically claim each due row
    const { data: claimed } = await supabase
      .from(SCHEDULE_TABLE)
      .update({ status: "sending", updated_at: now.toISOString() })
      .eq("id", row.id)
      .eq("status", "scheduled")
      .select("*")
      .maybeSingle();

    if (!claimed) continue;

    const item = mapDbRow(claimed as DbScheduledRow);
    try {
      const summary = await executeBroadcast(
        {
          title: item.title,
          body: item.body,
          url: item.url,
          audience: item.audience,
          includePaused: item.includePaused,
          respectQuietHours: item.respectQuietHours,
          fallbackName: item.fallbackName,
        },
        { dryRun: false, now, tagSuffix: item.id.slice(0, 8) }
      );

      await supabase
        .from(SCHEDULE_TABLE)
        .update({
          status: "sent",
          sent_at: new Date().toISOString(),
          result_summary: summary,
          error_message: null,
          updated_at: new Date().toISOString(),
        })
        .eq("id", item.id);

      sentBroadcasts += 1;
      deliveredDevices += summary.sent;
    } catch (err) {
      failedBroadcasts += 1;
      await supabase
        .from(SCHEDULE_TABLE)
        .update({
          status: "failed",
          error_message: (err as Error).message,
          updated_at: new Date().toISOString(),
        })
        .eq("id", item.id);
    }
  }

  return { due: dueRows.length, sentBroadcasts, deliveredDevices, failedBroadcasts };
}
