import { NextRequest, NextResponse } from "next/server";
import { runPushReminderCron } from "@/lib/push-cron-runner";

/**
 * Reminder sender.
 * Triggered by:
 * - Supabase pg_cron every 5 minutes (supabase/migrations/20261208_push_reminders_pg_cron.sql)
 * - GitHub Actions backup every 15 minutes (.github/workflows/push-reminders.yml)
 * - Vercel Cron daily safety net (vercel.json — 19:00 UTC / 20:00 WAT)
 *
 * Auth: Authorization: Bearer <CRON_SECRET>
 * Query: ?dryRun=1 → returns what would be sent + skip diagnostics without sending or writing.
 */

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

function authorized(req: NextRequest): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  return req.headers.get("authorization") === `Bearer ${secret}`;
}

async function handle(req: NextRequest) {
  if (!authorized(req)) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const dryRun = new URL(req.url).searchParams.get("dryRun") === "1";

  try {
    const result = await runPushReminderCron(dryRun);
    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}

export const GET = handle;
export const POST = handle;
