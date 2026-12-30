import { supabase } from "@/lib/supabase";
import {
  diagnoseReminder,
  isInReminderHoldout,
  stateAfterSend,
  type PushSubscriptionRow,
  type ReminderPlan,
} from "@/lib/reminder-rules";
import { ensureWebPushConfigured, sendPushToRow, type DeliveryOutcome } from "@/lib/push-sender";
import { dispatchScheduledLeagueDrops } from "@/lib/league-reminders";
import { dispatchScheduledFriendStreakReminders } from "@/lib/friend-streak-reminders";
import { dispatchScheduledBroadcasts } from "@/lib/admin-broadcasts";

const TABLE = "push_subscriptions";
const PAGE_SIZE = 1000;
const SEND_CONCURRENCY = 25;

interface FleetSnapshot {
  activeRows: PushSubscriptionRow[];
  pausedCount: number;
  disabledCount: number;
}

export async function loadPushFleet(): Promise<FleetSnapshot> {
  if (!supabase) return { activeRows: [], pausedCount: 0, disabledCount: 0 };

  const activeRows: PushSubscriptionRow[] = [];
  let pausedCount = 0;
  let disabledCount = 0;

  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error } = await supabase
      .from(TABLE)
      .select("*")
      .order("created_at", { ascending: true })
      .range(from, from + PAGE_SIZE - 1);
    if (error) throw new Error(error.message);

    const batch = (data ?? []) as Array<PushSubscriptionRow & { enabled?: boolean | null }>;
    for (const row of batch) {
      if (row.enabled === false) {
        disabledCount += 1;
      } else if (row.paused_at) {
        pausedCount += 1;
      } else {
        activeRows.push(row);
      }
    }

    if (batch.length < PAGE_SIZE) break;
  }

  return { activeRows, pausedCount, disabledCount };
}

async function deliver(row: PushSubscriptionRow, plan: ReminderPlan, now: Date): Promise<DeliveryOutcome> {
  const outcome = await sendPushToRow(row, plan.payload, {
    ttlSeconds: plan.ttlSeconds,
    urgency: plan.urgency,
  });
  if (outcome === "sent") {
    await supabase!.from(TABLE).update(stateAfterSend(row, plan, now)).eq("id", row.id);
  }
  return outcome;
}

export async function runPushReminderCron(dryRun: boolean) {
  if (!supabase) throw new Error("Supabase not configured.");
  if (!ensureWebPushConfigured()) throw new Error("VAPID keys not configured.");

  const now = new Date();
  const { activeRows: rows, pausedCount, disabledCount } = await loadPushFleet();

  const holdoutSkipped = rows.filter((r) => isInReminderHoldout(r.endpoint)).length;
  const diagnostics: Record<string, number> = {};
  const planned: Array<{ row: PushSubscriptionRow; plan: ReminderPlan }> = [];

  for (const row of rows) {
    const { plan, reason } = diagnoseReminder(row, now);
    diagnostics[reason] = (diagnostics[reason] ?? 0) + 1;
    if (plan) {
      planned.push({ row, plan });
    }
  }

  if (dryRun) {
    const [leagues, friendStreaks, scheduledBroadcasts] = await Promise.all([
      dispatchScheduledLeagueDrops(rows, now, true),
      dispatchScheduledFriendStreakReminders(rows, now, true),
      dispatchScheduledBroadcasts(now, true),
    ]);
    return {
      serverNowUtc: now.toISOString(),
      scanned: rows.length,
      pausedRows: pausedCount,
      disabledRows: disabledCount,
      holdoutSkipped,
      diagnostics,
      planned: planned.map(({ row, plan }) => ({
        id: row.id,
        timezone: row.timezone,
        reminderMinutes: row.reminder_minutes,
        kind: plan.kind,
        template: plan.payload.template,
        title: plan.payload.title,
        body: plan.payload.body,
      })),
      leagues,
      friendStreaks,
      scheduledBroadcasts,
    };
  }

  const tally: Record<DeliveryOutcome, number> & Record<string, number> = {
    sent: 0,
    expired: 0,
    failed: 0,
  };

  for (let i = 0; i < planned.length; i += SEND_CONCURRENCY) {
    const batch = planned.slice(i, i + SEND_CONCURRENCY);
    const results = await Promise.all(batch.map(({ row, plan }) => deliver(row, plan, now)));
    results.forEach((outcome, idx) => {
      tally[outcome] += 1;
      if (outcome === "sent") {
        const kind = batch[idx].plan.kind;
        tally[kind] = (tally[kind] ?? 0) + 1;
      }
    });
  }

  const [leagues, friendStreaks, scheduledBroadcasts] = await Promise.all([
    dispatchScheduledLeagueDrops(rows, now, false),
    dispatchScheduledFriendStreakReminders(rows, now, false),
    dispatchScheduledBroadcasts(now, false),
  ]);

  return {
    serverNowUtc: now.toISOString(),
    scanned: rows.length,
    pausedRows: pausedCount,
    disabledRows: disabledCount,
    holdoutSkipped,
    diagnostics,
    planned: planned.length,
    ...tally,
    leagues,
    friendStreaks,
    scheduledBroadcasts,
  };
}
