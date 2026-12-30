-- Scheduled Admin Push Broadcasts
-- Supports queuing one-off push notifications (with optional @username personalization)
-- dispatched automatically by /api/push/cron (pg_cron every 5 minutes + GitHub Actions backup).

CREATE TABLE IF NOT EXISTS public.scheduled_push_broadcasts (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title               TEXT NOT NULL,
  body                TEXT NOT NULL,
  url                 TEXT NOT NULL DEFAULT '/',
  audience            TEXT NOT NULL DEFAULT 'registered' CHECK (audience IN ('registered', 'all')),
  include_paused      BOOLEAN NOT NULL DEFAULT TRUE,
  respect_quiet_hours BOOLEAN NOT NULL DEFAULT TRUE,
  fallback_name       TEXT NOT NULL DEFAULT 'friend',
  scheduled_for       TIMESTAMPTZ NOT NULL,
  status              TEXT NOT NULL DEFAULT 'scheduled' CHECK (status IN ('scheduled', 'sending', 'sent', 'cancelled', 'failed')),
  sent_at             TIMESTAMPTZ,
  result_summary      JSONB,
  error_message       TEXT,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS scheduled_push_broadcasts_due_idx
  ON public.scheduled_push_broadcasts (status, scheduled_for)
  WHERE status = 'scheduled';

ALTER TABLE public.scheduled_push_broadcasts ENABLE ROW LEVEL SECURITY;
-- Service-role only (no public/anon policies): accessed exclusively via admin & cron API routes.
