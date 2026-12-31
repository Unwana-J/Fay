import { NextRequest, NextResponse } from "next/server";
import { isAdminAuthorized } from "@/lib/admin-auth";
import { supabase } from "@/lib/supabase";
import { diagnoseReminder } from "@/lib/reminder-rules";
import {
  ensureWebPushConfigured,
  sendPushToRow,
  type PushPayload,
  type PushTargetRow,
} from "@/lib/push-sender";
import {
  getEmailFromAddress,
  isEmailConfigured,
  sendBroadcastEmail,
} from "@/lib/email-sender";
import { runPushReminderCron } from "@/lib/push-cron-runner";
import {
  cancelScheduledBroadcast,
  createScheduledBroadcast,
  executeBroadcast,
  fetchAllSubscriptions,
  fetchRegisteredAndUsernames,
  listScheduledBroadcasts,
  lookupUsernameByUserId,
  personalizeBroadcastText,
  sanitizeFallbackName,
  sendScheduledBroadcastNow,
  updateScheduledBroadcast,
  type BroadcastChannel,
} from "@/lib/admin-broadcasts";
import {
  getMaxBodyLength,
  MAX_TITLE_LENGTH,
} from "@/lib/admin-broadcasts-shared";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const SUB_TABLE = "push_subscriptions";

function validateBroadcastFields(
  body: Record<string, unknown> | null,
  options?: { forceEmailLimits?: boolean }
) {
  const title = typeof body?.title === "string" ? body.title.trim() : "";
  const message = typeof body?.body === "string" ? body.body.trim() : "";
  const rawUrl = typeof body?.url === "string" ? body.url.trim() : "/";
  const url = rawUrl.startsWith("/") ? rawUrl : "/";
  const audience = body?.audience === "all" ? ("all" as const) : ("registered" as const);
  const channel: BroadcastChannel =
    body?.channel === "email" || body?.channel === "both" ? body.channel : "push";
  const includePaused = Boolean(body?.includePaused);
  const respectQuietHours = body?.respectQuietHours !== false;
  const fallbackName = sanitizeFallbackName(
    typeof body?.fallbackName === "string" ? body.fallbackName : undefined
  );

  const maxBodyLength = options?.forceEmailLimits
    ? getMaxBodyLength("email")
    : getMaxBodyLength(channel);

  if (!title || title.length > MAX_TITLE_LENGTH) {
    return { error: `Title is required (max ${MAX_TITLE_LENGTH} characters).` as const };
  }
  if (!message || message.length > maxBodyLength) {
    return {
      error: `Message body is required (max ${maxBodyLength} characters for ${channel === "email" || options?.forceEmailLimits ? "email" : "push"}).` as const,
    };
  }

  return {
    title,
    message,
    url,
    audience,
    channel,
    includePaused,
    respectQuietHours,
    fallbackName,
  };
}

export async function GET(req: NextRequest) {
  if (!isAdminAuthorized(req)) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  try {
    const now = new Date();
    const [subs, { registeredIds }, scheduledBroadcasts] = await Promise.all([
      fetchAllSubscriptions(),
      fetchRegisteredAndUsernames(),
      listScheduledBroadcasts(),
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
          supabaseConnected: Boolean(supabase),
          vapidConfigured: ensureWebPushConfigured(),
          cronSecretConfigured: Boolean(process.env.CRON_SECRET),
          resendConfigured: isEmailConfigured(),
          emailFrom: getEmailFromAddress(),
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
          scheduledBroadcasts,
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

  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  const action = typeof body?.action === "string" ? body.action : "";

  try {
    if (action === "schedule_broadcast") {
      const parsed = validateBroadcastFields(body);
      if ("error" in parsed) {
        return NextResponse.json({ error: parsed.error }, { status: 400 });
      }
      const rawScheduledFor = typeof body?.scheduledFor === "string" ? body.scheduledFor.trim() : "";
      const scheduledDate = new Date(rawScheduledFor);
      if (!rawScheduledFor || !Number.isFinite(scheduledDate.getTime())) {
        return NextResponse.json({ error: "Choose a valid date and time to schedule." }, { status: 400 });
      }
      if (scheduledDate.getTime() < Date.now() - 60_000) {
        return NextResponse.json(
          { error: "Scheduled time must be in the future." },
          { status: 400 }
        );
      }

      const item = await createScheduledBroadcast({
        title: parsed.title,
        body: parsed.message,
        url: parsed.url,
        audience: parsed.audience,
        channel: parsed.channel,
        includePaused: parsed.includePaused,
        respectQuietHours: parsed.respectQuietHours,
        fallbackName: parsed.fallbackName,
        scheduledFor: scheduledDate.toISOString(),
      });
      return NextResponse.json({ success: true, item });
    }

    if (action === "update_scheduled") {
      const id = typeof body?.id === "string" ? body.id.trim() : "";
      if (!id) {
        return NextResponse.json({ error: "Missing scheduled broadcast ID." }, { status: 400 });
      }
      const parsed = validateBroadcastFields(body);
      if ("error" in parsed) {
        return NextResponse.json({ error: parsed.error }, { status: 400 });
      }
      const rawScheduledFor = typeof body?.scheduledFor === "string" ? body.scheduledFor.trim() : "";
      const scheduledDate = new Date(rawScheduledFor);
      if (!rawScheduledFor || !Number.isFinite(scheduledDate.getTime())) {
        return NextResponse.json({ error: "Choose a valid date and time to schedule." }, { status: 400 });
      }
      if (scheduledDate.getTime() < Date.now() - 60_000) {
        return NextResponse.json(
          { error: "Scheduled time must be in the future." },
          { status: 400 }
        );
      }

      const item = await updateScheduledBroadcast(id, {
        title: parsed.title,
        body: parsed.message,
        url: parsed.url,
        audience: parsed.audience,
        channel: parsed.channel,
        includePaused: parsed.includePaused,
        respectQuietHours: parsed.respectQuietHours,
        fallbackName: parsed.fallbackName,
        scheduledFor: scheduledDate.toISOString(),
      });
      if (!item) {
        return NextResponse.json(
          { error: "Scheduled broadcast not found or already sent/cancelled." },
          { status: 404 }
        );
      }
      return NextResponse.json({ success: true, item });
    }

    if (action === "cancel_scheduled") {
      const id = typeof body?.id === "string" ? body.id.trim() : "";
      if (!id) {
        return NextResponse.json({ error: "Missing scheduled broadcast ID." }, { status: 400 });
      }
      const cancelled = await cancelScheduledBroadcast(id);
      if (!cancelled) {
        return NextResponse.json(
          { error: "Scheduled broadcast not found or already sent/cancelled." },
          { status: 404 }
        );
      }
      return NextResponse.json({ success: true, id });
    }

    if (action === "send_scheduled_now") {
      const id = typeof body?.id === "string" ? body.id.trim() : "";
      if (!id) {
        return NextResponse.json({ error: "Missing scheduled broadcast ID." }, { status: 400 });
      }
      const summary = await sendScheduledBroadcastNow(id);
      return NextResponse.json({ success: true, ...summary });
    }

    // Single test email (works even if Supabase isn't connected locally, as long as RESEND_API_KEY is set)
    if (action === "broadcast" && typeof body?.testEmail === "string" && body.testEmail.trim()) {
      const parsed = validateBroadcastFields(body, { forceEmailLimits: true });
      if ("error" in parsed) {
        return NextResponse.json({ error: parsed.error }, { status: 400 });
      }
      const testEmail = body.testEmail.trim();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(testEmail)) {
        return NextResponse.json({ error: "Enter a valid test email address." }, { status: 400 });
      }
      const testUsername = typeof body?.testUsername === "string" ? body.testUsername.trim() : "";
      const subject = personalizeBroadcastText(parsed.title, testUsername || null, parsed.fallbackName);
      const emailBody = personalizeBroadcastText(parsed.message, testUsername || null, parsed.fallbackName);
      const res = await sendBroadcastEmail({
        to: testEmail,
        subject,
        body: emailBody,
        path: parsed.url,
      });
      if (!res.ok) {
        return NextResponse.json({ error: res.error || "Test email failed." }, { status: 500 });
      }
      return NextResponse.json({ success: true, testEmail: true });
    }

    if (!supabase) {
      return NextResponse.json({ error: "Supabase not configured." }, { status: 500 });
    }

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
      const parsed = validateBroadcastFields(body);
      if ("error" in parsed) {
        return NextResponse.json({ error: parsed.error }, { status: 400 });
      }

      const dryRun = Boolean(body?.dryRun);
      const testEndpoint = typeof body?.testEndpoint === "string" ? body.testEndpoint.trim() : "";

      if (testEndpoint) {
        if (!ensureWebPushConfigured()) {
          return NextResponse.json({ error: "VAPID keys are not configured." }, { status: 500 });
        }

        const { data: testRow, error: testErr } = await supabase
          .from(SUB_TABLE)
          .select("id, endpoint, p256dh, auth, user_id, timezone")
          .eq("endpoint", testEndpoint)
          .maybeSingle();

        if (testErr || !testRow) {
          return NextResponse.json(
            {
              error:
                "Your current browser does not have an active push subscription yet. Enable reminders in /profile first.",
            },
            { status: 404 }
          );
        }

        const row = testRow as PushTargetRow & { user_id?: string | null };
        const username = await lookupUsernameByUserId(row.user_id);
        const todayKey = new Date().toISOString().slice(0, 10);
        const payload: PushPayload = {
          title: personalizeBroadcastText(parsed.title, username, parsed.fallbackName),
          body: personalizeBroadcastText(parsed.message, username, parsed.fallbackName),
          url: parsed.url,
          tag: `fey-broadcast-${todayKey}`,
          template: "admin_broadcast",
          renotify: true,
        };

        const outcome = await sendPushToRow(row, payload, {
          ttlSeconds: 3600,
          urgency: "high",
        });
        return NextResponse.json({
          success: outcome === "sent",
          testOnly: true,
          outcome,
        });
      }

      const summary = await executeBroadcast(
        {
          title: parsed.title,
          body: parsed.message,
          url: parsed.url,
          audience: parsed.audience,
          channel: parsed.channel,
          includePaused: parsed.includePaused,
          respectQuietHours: parsed.respectQuietHours,
          fallbackName: parsed.fallbackName,
        },
        { dryRun }
      );

      return NextResponse.json({
        success: true,
        dryRun,
        includePaused: parsed.includePaused,
        respectQuietHours: parsed.respectQuietHours,
        fallbackName: parsed.fallbackName,
        ...summary,
      });
    }

    return NextResponse.json({ error: "Unsupported action." }, { status: 400 });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}
