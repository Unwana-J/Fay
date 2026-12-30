import { NextRequest, NextResponse } from "next/server";
import { isAdminAuthorized } from "@/lib/admin-auth";
import { supabase } from "@/lib/supabase";
import {
  diagnoseReminder,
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
import { runPushReminderCron } from "@/lib/push-cron-runner";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const SUB_TABLE = "push_subscriptions";
const PAGE_SIZE = 1000;
const SEND_CONCURRENCY = 25;

type RawSubRow = PushSubscriptionRow & {
  enabled?: boolean | null;
  created_at?: string | null;
};

async function fetchAllSubscriptions(): Promise<RawSubRow[]> {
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

async function fetchRegisteredUserIds(): Promise<Set<string>> {
  const ids = new Set<string>();
  if (!supabase) return ids;
  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error } = await supabase
      .from("user_profiles")
      .select("id, email, is_banned, is_deactivated")
      .range(from, from + PAGE_SIZE - 1);
    if (error || !data) break;
    for (const row of data as Array<{
      id?: string | null;
      email?: string | null;
      is_banned?: boolean | null;
      is_deactivated?: boolean | null;
    }>) {
      if (row.id && row.email && row.email.trim().length > 0 && !row.is_banned && !row.is_deactivated) {
        ids.add(row.id.trim());
      }
    }
    if (data.length < PAGE_SIZE) break;
  }
  return ids;
}

export async function GET(req: NextRequest) {
  if (!isAdminAuthorized(req)) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }
  if (!supabase) {
    return NextResponse.json({ error: "Supabase not configured." }, { status: 500 });
  }

  try {
    const now = new Date();
    const [subs, registeredIds] = await Promise.all([
      fetchAllSubscriptions(),
      fetchRegisteredUserIds(),
    ]);

    let activeDevices = 0;
    let pausedDevices = 0;
    let disabledDevices = 0;
    let registeredDevicesActive = 0;
    let registeredDevicesPaused = 0;
    let guestDevicesActive = 0;
    let lastDailySentMs = 0;
    let lastAnySentMs = 0;

    const registeredUsersActive = new Set<string>();
    const registeredUsersIncludingPaused = new Set<string>();
    const diagnostics: Record<string, number> = {};

    for (const row of subs) {
      const enabled = row.enabled !== false;
      const paused = Boolean(row.paused_at);
      const uid = (row.user_id || "").trim();
      const isRegistered = Boolean(uid && registeredIds.has(uid));

      if (!enabled) {
        disabledDevices += 1;
      } else if (paused) {
        pausedDevices += 1;
        if (isRegistered) {
          registeredDevicesPaused += 1;
          registeredUsersIncludingPaused.add(uid);
        }
      } else {
        activeDevices += 1;
        if (isRegistered) {
          registeredDevicesActive += 1;
          registeredUsersActive.add(uid);
          registeredUsersIncludingPaused.add(uid);
        } else {
          guestDevicesActive += 1;
        }
        const { reason } = diagnoseReminder(row, now);
        diagnostics[reason] = (diagnostics[reason] ?? 0) + 1;
      }

      const dailyTs = row.last_daily_sent_at ? new Date(row.last_daily_sent_at).getTime() : 0;
      if (Number.isFinite(dailyTs) && dailyTs > lastDailySentMs) lastDailySentMs = dailyTs;

      const anyTs = Math.max(
        dailyTs,
        row.last_sent_at ? new Date(row.last_sent_at).getTime() : 0,
        row.last_risk_sent_at ? new Date(row.last_risk_sent_at).getTime() : 0
      );
      if (Number.isFinite(anyTs) && anyTs > lastAnySentMs) lastAnySentMs = anyTs;
    }

    return NextResponse.json(
      {
        success: true,
        data: {
          serverNowUtc: now.toISOString(),
          vapidConfigured: ensureWebPushConfigured(),
          cronSecretConfigured: Boolean(process.env.CRON_SECRET),
          fleet: {
            totalDevices: subs.length,
            activeDevices,
            pausedDevices,
            disabledDevices,
            registeredMembersTotal: registeredIds.size,
            registeredDevicesActive,
            registeredDevicesPaused,
            registeredMembersReachable: registeredUsersActive.size,
            registeredMembersReachableWithPaused: registeredUsersIncludingPaused.size,
            guestDevicesActive,
            lastDailySentIso: lastDailySentMs > 0 ? new Date(lastDailySentMs).toISOString() : null,
            lastAnySentIso: lastAnySentMs > 0 ? new Date(lastAnySentMs).toISOString() : null,
          },
          diagnostics,
        },
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  if (!isAdminAuthorized(req)) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }
  if (!supabase) {
    return NextResponse.json({ error: "Supabase not configured." }, { status: 500 });
  }

  const body = await req.json().catch(() => null);
  const action = typeof body?.action === "string" ? body.action : "";

  try {
    if (action === "trigger_cron") {
      const dryRun = Boolean(body?.dryRun);
      const result = await runPushReminderCron(dryRun);
      return NextResponse.json({ success: true, dryRun, result });
    }

    if (action === "resume_paused") {
      const { data, error } = await supabase
        .from(SUB_TABLE)
        .update({ paused_at: null, consecutive_ignored: 0, updated_at: new Date().toISOString() })
        .eq("enabled", true)
        .not("paused_at", "is", null)
        .select("id");

      if (error) {
        return NextResponse.json({ error: error.message }, { status: 500 });
      }
      return NextResponse.json({ success: true, resumedCount: data?.length ?? 0 });
    }

    if (action === "broadcast") {
      if (!ensureWebPushConfigured()) {
        return NextResponse.json({ error: "VAPID keys are not configured." }, { status: 500 });
      }

      const title = typeof body?.title === "string" ? body.title.trim() : "";
      const message = typeof body?.body === "string" ? body.body.trim() : "";
      const rawUrl = typeof body?.url === "string" ? body.url.trim() : "/";
      const url = rawUrl.startsWith("/") ? rawUrl : "/";
      const audience = body?.audience === "all" ? "all" : "registered";
      const includePaused = Boolean(body?.includePaused);
      const respectQuietHours = body?.respectQuietHours !== false;
      const dryRun = Boolean(body?.dryRun);
      const testEndpoint = typeof body?.testEndpoint === "string" ? body.testEndpoint.trim() : "";

      if (!title || title.length > 90) {
        return NextResponse.json({ error: "Title is required (max 90 characters)." }, { status: 400 });
      }
      if (!message || message.length > 240) {
        return NextResponse.json({ error: "Message body is required (max 240 characters)." }, { status: 400 });
      }

      const now = new Date();
      const todayKey = now.toISOString().slice(0, 10);
      const payload: PushPayload = {
        title,
        body: message,
        url,
        tag: `fey-broadcast-${todayKey}`,
        template: "admin_broadcast",
        renotify: true,
      };

      // Single-device test send (lets the admin preview on their own phone before broadcasting)
      if (testEndpoint) {
        const { data: testRow, error: testErr } = await supabase
          .from(SUB_TABLE)
          .select("id, endpoint, p256dh, auth, user_id, timezone")
          .eq("endpoint", testEndpoint)
          .maybeSingle();

        if (testErr || !testRow) {
          return NextResponse.json(
            { error: "Your current browser does not have an active push subscription yet. Enable reminders in /profile first." },
            { status: 404 }
          );
        }

        const outcome = await sendPushToRow(testRow as PushTargetRow, payload, {
          ttlSeconds: 3600,
          urgency: "high",
        });
        return NextResponse.json({
          success: outcome === "sent",
          testOnly: true,
          outcome,
        });
      }

      const [subs, registeredIds] = await Promise.all([
        fetchAllSubscriptions(),
        audience === "registered" ? fetchRegisteredUserIds() : Promise.resolve(new Set<string>()),
      ]);

      const audienceMatched = subs.filter((row) => {
        if (row.enabled === false) return false;
        if (!includePaused && row.paused_at) return false;
        if (audience === "registered") {
          const uid = (row.user_id || "").trim();
          return Boolean(uid && registeredIds.has(uid));
        }
        return true;
      });

      const eligible = audienceMatched.filter((row) => {
        if (!respectQuietHours) return true;
        const local = localParts(now, row.timezone || "Africa/Lagos");
        return local.minutes >= QUIET_END_MIN && local.minutes < QUIET_START_MIN;
      });
      const quietSkipped = audienceMatched.length - eligible.length;

      const uniqueUsers = new Set(
        eligible.map((r) => (r.user_id || "").trim() || r.id)
      ).size;

      if (dryRun) {
        return NextResponse.json({
          success: true,
          dryRun: true,
          audience,
          includePaused,
          respectQuietHours,
          targeted: eligible.length,
          uniqueUsers,
          quietSkipped,
        });
      }

      const tally = { sent: 0, expired: 0, failed: 0 };
      for (let i = 0; i < eligible.length; i += SEND_CONCURRENCY) {
        const batch = eligible.slice(i, i + SEND_CONCURRENCY);
        const results = await Promise.all(
          batch.map((row) =>
            sendPushToRow(row, payload, {
              ttlSeconds: 24 * 3600,
              urgency: "normal",
            })
          )
        );
        for (const outcome of results) tally[outcome] += 1;
      }

      return NextResponse.json({
        success: true,
        dryRun: false,
        audience,
        targeted: eligible.length,
        uniqueUsers,
        quietSkipped,
        ...tally,
      });
    }

    return NextResponse.json({ error: "Unsupported action." }, { status: 400 });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}
